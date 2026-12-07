import paper from 'paper/dist/paper-core';
import { POLYGON_MIN, POLYGON_MAX, validateVectorScene } from '../../utils/vectorDesign';

export const ART = { width: 720, height: 420 };
const SHAPES = { rect: '사각형', ellipse: '타원', star: '별', polygon: '다각형', line: '선' };
const BOOLEAN = { unite: '합치기', subtract: '앞 빼기', intersect: '교차', exclude: '겹침 제외' };
export const PALETTE = ['#173e30', '#527d50', '#95bc63', '#ff8038', '#ffcd70', '#fff0c5', '#b36a94', '#ffffff'];

export function createVectorEngine(canvas, notify, scene) {
    const s = new paper.PaperScope();
    s.setup(canvas);
    const project = s.project, view = s.view, center = new s.Point(ART.width/2, ART.height/2);
    view.viewSize = new s.Size(ART.width, ART.height);
    view.center = center;
    let tool = 'select', fill = PALETTE[3], stroke = PALETTE[0], weight = 3, copy = [], additive = false;
    let text = '나의 굿즈', pen = null, gesture = null, picks = [], cursor = -1, message = '';
    let outline = true, sides = 6;
    const history = [];
    const items = () => project.activeLayer.children;
    const root = item => { while (item && item.parent !== project.activeLayer) item = item.parent; return item; };
    const refresh = () => {
        view.update();
        const bounds = !gesture && !pen && picks.length === 1 ? picks[0].bounds : null;
        notify({ tool, fill, stroke, weight, outline, sides, polygonSelected: picks.length===1 && Boolean(picks[0].data.polygonSides), text, additive, message, drafting: Boolean(pen),
            size: bounds ? { id: picks[0].id, width: bounds.width, height: bounds.height } : null,
            selected: picks.length, points:picks.length===1 && picks[0] instanceof s.Path ? picks[0].segments.length : null,
            zoom: Math.round(view.zoom * 100), undo: cursor > 0, redo: cursor < history.length - 1,
            booleanReady: picks.length === 2 && picks.every(isClosed),
            layers: [...items()].reverse().map(i => ({ id:i.id, name:i.data.label || '패스', active:picks.includes(i) })) });
    };
    const choose = list => {
        project.deselectAll(); picks = [...new Set(list.filter(Boolean))];
        for (const i of picks) { i.selected = true; if (tool === 'node' && i instanceof s.Path) i.fullySelected = true; }
        const i=picks.length===1 && picks[0];
        if (i && ['select','node'].includes(tool)) {
            if (i.fillColor && !i.fillColor.gradient) fill=i.fillColor.toCSS(true);
            if (i.strokeColor && !i.strokeColor.gradient) stroke=i.strokeColor.toCSS(true);
            if (i instanceof s.PointText) text=i.content;
            outline = Boolean(i.strokeColor && i.strokeWidth > 0);
            if (outline) weight=i.strokeWidth;
            if (i.data.polygonSides) sides=i.data.polygonSides;
        }
    };
    function isClosed(i) {
        return i instanceof s.Path ? i.closed : i instanceof s.CompoundPath && i.children.every(p => p.closed);
    }
    function save() {
        const value = project.exportJSON({ precision: 4 });
        if (history[cursor] !== value) {
            history.splice(cursor + 1); history.push(value);
            if (history.length > 55) history.shift();
            cursor = history.length - 1;
        }
        refresh();
    }
    function cancelGesture() {
        if (gesture?.temporary && gesture.item !== pen) gesture.item?.remove();
        if (pen) { pen.remove(); pen = null; }
        gesture = null; choose(picks.filter(i => i.isInserted()));
    }
    function finishPen(closed = false) {
        if (!pen) return;
        if (pen.segments.length < (closed ? 3 : 2)) { message = '점을 더 찍거나 Esc로 취소하세요.'; refresh(); return; }
        if (!closed && !outline) { message='열린 선은 테두리를 켜거나 패스를 닫아 주세요.'; refresh(); return; }
        pen.closed = closed;
        pen.fillColor = closed ? fill : null;
        pen.strokeColor = outline ? stroke : null;
        pen.strokeWidth = outline ? weight : 0;
        const result = pen; pen = null; gesture = null; choose([result]); save();
    }
    function setTool(next) {
        cancelGesture(); tool = next; message = '';
        choose(['select', 'node'].includes(next) ? picks : []); refresh();
    }
    function readPoint(e) {
        const r = canvas.getBoundingClientRect();
        return view.viewToProject(new s.Point((e.clientX-r.left)*view.viewSize.width/r.width, (e.clientY-r.top)*view.viewSize.height/r.height));
    }
    function hit(point, nodes = false) {
        return project.hitTest(point, { fill:true, stroke:true, segments:nodes, handles:nodes,
            tolerance: (nodes ? 8 : 5)/view.zoom });
    }
    function shape(kind, a, b) {
        const vec = b.subtract(a), len = Math.max(vec.length, 1);
        const box = new s.Rectangle(a,b);
        const item = kind === 'rect' ? new s.Path.Rectangle(box) : kind === 'ellipse' ? new s.Path.Ellipse(box)
            : kind === 'star' ? new s.Path.Star(a,5,len*.45,len) : kind === 'polygon' ? new s.Path.RegularPolygon(a,sides,len)
            : new s.Path.Line(a,b);
        item.set({ fillColor: kind === 'line' ? null : fill, strokeColor:outline?stroke:null, strokeWidth:outline?weight:0,
            strokeJoin:'round', strokeCap:'round', data:kind==='polygon'?{label:sides+'각형',polygonSides:sides}:{label:SHAPES[kind]} });
        return item;
    }
    function down(e) {
        if (e.button !== 0 || gesture || !e.isPrimary) return;
        s.activate(); canvas.focus({preventScroll:true});
        const p = readPoint(e); canvas.setPointerCapture(e.pointerId);
        const base = { start:p, last:p, pointer:e.pointerId };
        if (!outline && ['line','pencil'].includes(tool)) { message='선을 그리려면 테두리를 켜 주세요.'; refresh(); return; }
        if (['anchorAdd','anchorRemove','scissors'].includes(tool)) {
            const h=project.hitTest(p,{segments:true,curves:true,tolerance:9/view.zoom,
                match:result=>result.item instanceof s.Path});
            if (!h) { message='패스 윤곽선 또는 앵커 가까이를 클릭하세요.'; refresh(); return; }
            const path=h.item, loc=path.getNearestLocation(path.globalToLocal(p));
            if (tool==='anchorAdd') {
                if (!loc || h.type==='segment' || !path.divideAt(loc)) { message='두 앵커 사이의 선을 클릭하세요.'; refresh(); return; }
            } else if (tool==='anchorRemove') {
                if (!h.segment || path.segments.length <= (path.closed?3:2)) { message='기존 앵커를 선택하세요. 패스의 최소 점 개수는 유지합니다.'; refresh(); return; }
                h.segment.remove();
            } else {
                if ((!path.closed && (loc.offset<.1 || loc.offset>path.length-.1)) || !path.splitAt(loc)) { message='끝점이 아닌 윤곽선을 선택하세요.'; refresh(); return; }
            }
            delete path.data.polygonSides;
            choose([root(path)]); message='패스를 수정했습니다.'; save(); return;
        } else if (tool === 'pen') {
            if (pen && pen.segments.length >= 3 && p.getDistance(pen.firstSegment.point) < 10/view.zoom) { finishPen(true); return; }
            if (!pen) { choose([]); pen = new s.Path({ strokeColor:stroke, strokeWidth:Math.max(1,weight), data:{label:'펜 패스'} }); }
            const seg = pen.add(p); pen.fullySelected = true; gesture = { ...base, seg };
        } else if (tool === 'pencil') {
            choose([]); const item = new s.Path({segments:[p], strokeColor:stroke, strokeWidth:weight, strokeCap:'round', data:{label:'연필선'}});
            gesture = {...base, item, temporary:true};
        } else if (SHAPES[tool]) { choose([]); gesture = {...base, temporary:true}; }
        else if (tool === 'hand') gesture = base;
        else if (tool === 'text') {
            if (!text.trim()) { message = '오른쪽 속성에 문구를 먼저 입력하세요.'; refresh(); return; }
            const label = new s.PointText({point:p, content:text, fontFamily:'sans-serif',fontWeight:'bold',fontSize:32,fillColor:fill,strokeColor:outline?stroke:null,strokeWidth:outline?weight:0,data:{label:'문자'}});
            choose([label]); save(); return;
        } else {
            const h = hit(p,tool === 'node'), i = root(h?.item);
            if (tool === 'dropper') {
                if (h?.item.fillColor && !h.item.fillColor.gradient) { fill = h.item.fillColor.toCSS(true); message = '면 색을 추출했습니다.'; }
            } else if (tool === 'node') {
                choose(i ? [i] : []);
                if (h?.segment && ['segment','handle-in','handle-out'].includes(h.type)) gesture = {...base, seg:h.segment, part:h.type};
            } else if ((e.shiftKey || additive) && i) choose(picks.includes(i) ? picks.filter(v=>v!==i) : [...picks,i]);
            else { if (!picks.includes(i)) choose(i ? [i] : []); if (i) gesture = base; }
        }
        refresh();
    }
    function move(e) {
        if (!gesture || gesture.pointer !== e.pointerId) return;
        const p = readPoint(e), delta = p.subtract(gesture.last);
        if (tool === 'hand') { view.center = view.center.subtract(delta); return; }
        if (tool === 'select') picks.forEach(i => { i.position = i.position.add(delta); });
        else if (tool === 'node') {
            const seg = gesture.seg;
            if (delta.length) delete seg.path.data.polygonSides;
            if (gesture.part === 'segment') seg.point = seg.point.add(delta);
            else if (gesture.part === 'handle-in') seg.handleIn = p.subtract(seg.point);
            else seg.handleOut = p.subtract(seg.point);
        } else if (tool === 'pen') {
            const d = p.subtract(gesture.seg.point);
            gesture.seg.handleOut = d; gesture.seg.handleIn = d.negate();
        } else if (tool === 'pencil') { if (delta.length >= 1) gesture.item.add(p); }
        else if (SHAPES[tool]) { gesture.item?.remove(); gesture.item = shape(tool,gesture.start,p); }
        gesture.last = p; view.update();
    }
    function up(e) {
        if (!gesture || gesture.pointer !== e.pointerId) return;
        const g = gesture; gesture = null;
        if (tool === 'pen' || tool === 'hand') { refresh(); return; }
        if (SHAPES[tool] || tool === 'pencil') {
            if (!g.item || g.last.getDistance(g.start) < 2 && (tool !== 'pencil' || g.item.length < 3)) {
                g.item?.remove(); refresh(); return;
            }
            if (tool === 'pencil') g.item.simplify(2);
            choose([g.item]);
        }
        save();
    }
    const cancel = () => { cancelGesture(); refresh(); };
    const listeners = { pointerdown:down, pointermove:move, pointerup:up, pointercancel:cancel };
    for (const [name,handler] of Object.entries(listeners)) canvas.addEventListener(name,handler);
    function setting(key,value) {
        if (key === 'sides') {
            if (!Number.isInteger(value) || value < POLYGON_MIN || value > POLYGON_MAX) return;
            sides=value;
            const item=picks.length===1 && picks[0];
            if (item?.data?.polygonSides && item instanceof s.Path) {
                const origin=item.segments.reduce((sum,seg)=>sum.add(seg.point),new s.Point(0,0)).divide(item.segments.length);
                const first=item.firstSegment.point.subtract(origin), sign=item.clockwise ? 1 : -1;
                item.removeSegments();
                for(let n=0;n<sides;n++) item.add(origin.add(first.rotate(sign*n*360/sides)));
                item.data={label:sides+'각형',polygonSides:sides}; choose([item]); save(); return;
            }
        }
        if (key === 'outline') outline=Boolean(value);
        if (key === 'additive') additive = value;
        if (key === 'text') { text = value; }
        if (key === 'fill') fill = value;
        if (key === 'stroke') stroke = value;
        if (key === 'weight') {
            if (!Number.isFinite(value) || value<.5 || value>48) return;
            weight = value;
        }
        if (key === 'text' && tool !== 'text') {
            const labels = picks.filter(i=>i instanceof s.PointText);
            if (labels.length) { labels.forEach(i=>{i.content=value;}); save(); return; }
        }
        if (['fill','stroke','weight','outline'].includes(key) && picks.length && !gesture && !pen) {
            for (const i of picks) {
                if (key==='fill') i.fillColor=value;
                else { i.strokeColor=outline?stroke:null; i.strokeWidth=outline?weight:0; }
            }
            save(); return;
        }
        refresh();
    }
    function resize(axis, value, proportional) {
        if (pen || gesture || picks.length !== 1 || !Number.isFinite(value) || value <= 0) return;
        const item = picks[0], bounds = item.bounds;
        const current = bounds[axis];
        if (!current || current === value) return;
        const ratio = value / current;
        item.scale(proportional || axis === 'width' ? ratio : 1,
            proportional || axis === 'height' ? ratio : 1, bounds.center);
        save();
    }
    function command(cmd) {
        s.activate(); message = '';
        if (cmd === 'finish' || cmd === 'close') return finishPen(cmd === 'close');
        if (cmd === 'cancel') return cancel();
        if (pen || gesture) { message = '먼저 패스를 완료하거나 Esc로 취소하세요.'; refresh(); return; }
        if (cmd === 'undo' || cmd === 'redo') {
            const next = cursor + (cmd === 'undo' ? -1 : 1);
            if (history[next]) { choose([]); project.clear(); project.importJSON(history[next]); project.deselectAll(); cursor = next; }
        } else if (cmd === 'zoomIn' || cmd === 'zoomOut') { view.zoom = Math.max(.5, Math.min(3,view.zoom*(cmd === 'zoomIn' ? 1.25 : .8))); }
        else if (cmd === 'fit') { view.zoom=1; view.center=center; }
        else if (cmd === 'copy') { if (picks.length) copy=picks.map(i=>i.exportJSON()); }
        else if (cmd === 'paste') {
            if (copy.length) { choose(copy.map(json=>{ const i=project.activeLayer.importJSON(json); i.position=i.position.add([14,14]); return i; })); save(); return; }
        } else if (cmd === 'all') choose([...items()]);
        else if (cmd === 'blank') { choose([]); project.activeLayer.removeChildren(); save(); return; }
        else if (BOOLEAN[cmd] && picks.length === 2 && picks.every(isClosed)) {
            const [a,b] = [...picks].sort((a,b)=>a.index-b.index);
            const result = a[cmd](b,{insert:false});
            if (result.isEmpty() || Math.abs(result.area)<.01) { message='결과 면적이 없어 원본을 유지했습니다.'; refresh(); return; }
            result.insertAbove(b); a.remove(); b.remove(); result.data={label:BOOLEAN[cmd]}; choose([result]); save(); return;
        } else if (picks.length) {
            if (cmd === 'delete') { picks.forEach(i=>i.remove()); choose([]); }
            else if (cmd === 'duplicate') choose(picks.map(i=>{const c=i.clone(); c.position=c.position.add([14,14]); return c;}));
            else if (cmd === 'front') [...picks].sort((a,b)=>a.index-b.index).forEach(i=>i.bringToFront());
            else if (cmd === 'back') [...picks].sort((a,b)=>b.index-a.index).forEach(i=>i.sendToBack());
            else if (cmd === 'group' && picks.length>1) { const g=new s.Group([...picks].sort((a,b)=>a.index-b.index)); g.data.label='그룹'; choose([g]); }
            else if (cmd === 'ungroup' && picks.length === 1 && picks[0] instanceof s.Group) {
                const group=picks[0], children=[...group.children]; children.forEach(i=>i.insertBelow(group)); group.remove(); choose(children);
            } else if (cmd === 'gradient') picks.forEach(i=>{ i.fillColor={ gradient:{stops:[fill,stroke]},origin:i.bounds.leftCenter,destination:i.bounds.rightCenter }; });
            else if (cmd === 'center') picks.forEach(i=>{i.position.x=center.x;});
            else if (cmd === 'rotate') picks.forEach(i=>i.rotate(15));
            else if (cmd === 'flip') picks.forEach(i=>i.scale(-1,1));
            else if (cmd === 'grow' || cmd === 'shrink') picks.forEach(i=>i.scale(cmd === 'grow' ? 1.1 : 1/1.1));
            else { refresh(); return; }
            save(); return;
        }
        refresh();
    }
    function snapshot() {
        if (pen || gesture || !items().length) throw new Error('저장할 디자인이나 패스를 먼저 완성해 주세요.');
        const selected=[...picks], z=view.zoom, c=view.center.clone();
        choose([]); view.zoom=1; view.center=center; view.update();
        try {
            const scene=validateVectorScene(JSON.parse(project.exportJSON({precision:5})));
            const b=project.activeLayer.strokeBounds.intersect(new s.Rectangle(0,0,ART.width,ART.height));
            if (b.width<=0 || b.height<=0) throw new Error('아트보드 안에 디자인을 배치해 주세요.');
            const crop=document.createElement('canvas'), ratio=canvas.width/ART.width;
            const x=Math.floor(b.left*ratio), y=Math.floor(b.top*ratio);
            crop.width=Math.ceil(b.right*ratio)-x; crop.height=Math.ceil(b.bottom*ratio)-y;
            crop.getContext('2d').drawImage(canvas,x,y,crop.width,crop.height,0,0,crop.width,crop.height);
            return {scene, preview:new Promise((resolve,reject)=>crop.toBlob(blob=>blob?resolve(blob):reject(new Error('미리보기 생성에 실패했습니다.')),'image/png'))};
        } finally { view.zoom=z; view.center=c; choose(selected); refresh(); }
    }
    if (scene) {
        try { project.importJSON(validateVectorScene(scene)); project.deselectAll(); }
        catch (error) { for (const [name,handler] of Object.entries(listeners)) canvas.removeEventListener(name,handler); s.remove(); throw error; }
    }
    save();
    return {setTool,setting,resize,command,snapshot,
        select(id,multi=false) { if (pen || gesture) return; const i=items().find(el=>el.id===id); if(!i)return;
            tool='select'; choose(multi||additive ? (picks.includes(i)?picks.filter(el=>el!==i):[...picks,i]) : [i]); refresh(); },
        dispose(){ for(const [name,handler] of Object.entries(listeners)) canvas.removeEventListener(name,handler); s.remove(); },
    };
}
