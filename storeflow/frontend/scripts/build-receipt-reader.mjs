import {readFileSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const packed = path => gzipSync(read(path)).toString('base64');
const runtime = 'node_modules/onnxruntime-web/';
const models = 'assets/receipt-models/';
const html = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; img-src data:; connect-src blob:">
<!-- ${read(models + 'NOTICE')}
${read(models + 'LICENSE')} -->
<script>${read(runtime + 'dist/ort.wasm.min.js')}</script>
<script type="module">
const wasm = '${packed(runtime + 'dist/ort-wasm-simd.wasm')}';
const detectorModel = '${packed(models + 'det.onnx')}';
const recognizerModel = '${packed(models + 'rec.onnx')}';
const alphabet = ${JSON.stringify(['', ...read(models + 'dict.txt').toString().trimEnd().split(/\r?\n/), ' ']).replace(/</g,'\\u003c')};
${read('src/features/inventory/ocr/reader.js')}
</script>`;
writeFileSync(new URL('../assets/receipt-reader.html', import.meta.url), html);
