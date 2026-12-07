// This module runs inside the isolated WebView/iframe built by build-receipt-reader.mjs.
function send(message) {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  else window.parent.postMessage(message, '*');
}

async function unpack(encoded) {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function canvas(width, height) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element.getContext('2d', {willReadFrequently: true});
}

function imageTensor(context, mean, deviation) {
  const {width, height} = context.canvas;
  const pixels = context.getImageData(0, 0, width, height).data;
  const plane = width * height;
  const data = new Float32Array(plane * 3);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < plane; i++) {
      data[c * plane + i] = (pixels[i * 4 + 2 - c] / 255 - mean[c]) / deviation[c];
    }
  }
  return new ort.Tensor('float32', data, [1, 3, height, width]);
}

async function predict(session, input) {
  try {
    const outputs = await session.run({[session.inputNames[0]]: input});
    return outputs[session.outputNames[0]];
  } finally {
    input.dispose();
  }
}

// The detector returns a probability for each pixel inside a text region.
function textRegions(scores, width, height) {
  const mask = Uint8Array.from(scores, value => value >= 0.3 ? 1 : 0);
  const queue = new Int32Array(mask.length);
  const boxes = [];
  for (let seed = 0; seed < mask.length; seed++) {
    if (!mask[seed]) continue;
    mask[seed] = 0;
    queue[0] = seed;
    let head = 0, tail = 1, left = width, top = height, right = 0, bottom = 0, sum = 0;
    function visit(index) {
      if (mask[index]) { mask[index] = 0; queue[tail++] = index; }
    }
    while (head < tail) {
      const pos = queue[head++];
      const x = pos % width, y = Math.floor(pos / width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      sum += scores[pos];
      if (x > 0) visit(pos - 1);
      if (x + 1 < width) visit(pos + 1);
      if (y > 0) visit(pos - width);
      if (y + 1 < height) visit(pos + width);
    }
    if (tail < 12 || sum / tail < 0.55 || Math.min(right - left, bottom - top) < 2) continue;
    const pad = 0.42 * Math.min(right - left, bottom - top);
    boxes.push({left: Math.max(0, left-pad), top: Math.max(0, top-pad),
      right: Math.min(width, right+1+pad), bottom: Math.min(height, bottom+1+pad)});
  }
  return boxes.sort((a,b) => (a.top + a.bottom) - (b.top + b.bottom));
}

function decodeLine(output) {
  const [, steps, classes] = output.dims;
  if (classes !== alphabet.length) throw new Error('OCR alphabet mismatch');
  let last = -1, text = '', confidence = 0, count = 0;
  for (let i = 0; i < steps; i++) {
    let best = 0;
    const offset = i * classes;
    for (let j = 1; j < classes; j++) {
      if (output.data[offset+j] > output.data[offset+best]) best = j;
    }
    if (best !== 0 && best !== last) {
      text += alphabet[best]; confidence += output.data[offset+best]; count++;
    }
    last = best;
  }
  return {text: text.normalize('NFC').trim(), confidence: count ? confidence/count : 0};
}

async function readRegion(image, box, sx, sy, recognizer, upsideDown) {
  const w = (box.right-box.left)*sx, h = (box.bottom-box.top)*sy;
  const vertical = h > w * 1.6;
  const width = Math.max(8, Math.min(1280, Math.ceil(48 * (vertical ? h/w : w/h))));
  const context = canvas(Math.max(320, width), 48);
  // The model expects zero padding after pixel normalization (mid-grey before normalization).
  context.fillStyle = '#808080';
  context.fillRect(0,0,context.canvas.width,48);
  context.translate(width/2,24);
  context.rotate((vertical ? -Math.PI/2 : 0) + (upsideDown ? Math.PI : 0));
  const dw = vertical ? 48 : width, dh = vertical ? width : 48;
  context.drawImage(image, box.left*sx, box.top*sy, w,h, -dw/2,-dh/2,dw,dh);
  const output = await predict(recognizer, imageTensor(context, [0.5,0.5,0.5], [0.5,0.5,0.5]));
  try { return decodeLine(output); } finally { output.dispose(); }
}

async function readDocument(image, detector, recognizer) {
  const ratio = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
  const size = n => Math.max(32, Math.round(n * ratio / 32) * 32);
  const view = canvas(size(image.naturalWidth), size(image.naturalHeight));
  view.drawImage(image, 0, 0, view.canvas.width, view.canvas.height);
  const detection = await predict(detector, imageTensor(view, [0.485,0.456,0.406], [0.229,0.224,0.225]));
  const [, , height, width] = detection.dims;
  let regions;
  try { regions = textRegions(detection.data, width, height); } finally { detection.dispose(); }
  const lines = [];
  for (const box of regions) {
    const sx = image.naturalWidth / width, sy = image.naturalHeight / height;
    let line = await readRegion(image, box, sx, sy, recognizer, false);
    let flipped = false;
    if (line.confidence < 0.8) {
      const reversed = await readRegion(image, box, sx, sy, recognizer, true);
      if (reversed.confidence > line.confidence) { line = reversed; flipped = true; }
    }
    if (!line.text || line.confidence < 0.65) continue;
    lines.push({box, text: line.text, flipped, vertical: (box.bottom-box.top)*sy > (box.right-box.left)*sx*1.6});
  }
  // Reconstruct rows in the document's reading direction, including sideways camera photos.
  const vertical = lines.filter(line => line.vertical).length > lines.length / 2;
  const aligned = lines.filter(line => line.vertical === vertical);
  const direction = aligned.filter(line => line.flipped).length > aligned.length / 2 ? -1 : 1;
  const parts = lines.map(({box, text}) => ({
    center: direction * (vertical ? -(box.left+box.right) : box.top+box.bottom) / 2,
    left: direction * (vertical ? box.top : box.left),
    height: vertical ? box.right-box.left : box.bottom-box.top,
    text,
  })).sort((a,b) => a.center-b.center);
  const rows = [];
  for (const part of parts) {
    let row = rows.find(row => Math.abs(row.center-part.center) < 0.45*Math.min(row.height,part.height));
    if (!row) { row = {center: part.center, height: part.height, parts: []}; rows.push(row); }
    row.parts.push(part);
  }
  return rows.map(row => row.parts.sort((a,b) => a.left-b.left).map(part => part.text).join(' ')).join('\n');
}

let started = false;
async function recognize(base64) {
  if (started || typeof base64 !== 'string') return;
  started = true;
  let detector, recognizer, wasmUrl;
  try {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + base64;
    await image.decode();
    wasmUrl = URL.createObjectURL(new Blob([await unpack(wasm)], {type:'application/wasm'}));
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = {'ort-wasm-simd.wasm': wasmUrl};
    const options = {executionProviders: ['wasm']};
    detector = await ort.InferenceSession.create(await unpack(detectorModel), options);
    recognizer = await ort.InferenceSession.create(await unpack(recognizerModel), options);
    send({type:'result', text: await readDocument(image, detector, recognizer)});
  } catch {
    send({type:'error'});
  } finally {
    await recognizer?.release();
    await detector?.release();
    if (wasmUrl) URL.revokeObjectURL(wasmUrl);
  }
}

window.recognizeReceipt = recognize;
window.addEventListener('message', event => {
  if (event.source === window.parent && event.data?.type === 'scan') recognize(event.data.image);
});
send({type:'ready'});
