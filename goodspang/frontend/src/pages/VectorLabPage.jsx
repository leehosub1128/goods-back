import { createElement, lazy, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getDesignDocument } from '../api/designApi';
import { selectVersion } from '../utils/designVersions';
import { POLYGON_MIN, POLYGON_MAX, vectorSource } from '../utils/vectorDesign';
import VectorSavePanel from '../components/vector-lab/VectorSavePanel';
import CanvasBackdrop from '../components/design-custom/CanvasBackdrop';
import { MousePointer2, Spline, PenTool, Pencil, Square, Circle, Star, Hexagon, Minus, Type, Pipette,
    Hand, Undo2, Redo2, ZoomIn, ZoomOut, Layers, Trash2, Plus, ChevronUp, ChevronDown,
    CirclePlus, CircleMinus, Scissors } from 'lucide-react';
import { ART, PALETTE, createVectorEngine } from '../components/vector-lab/vectorEngine';
import './VectorLabPage.css';
import CustomWorkspaceHeader from '../components/CustomWorkspaceHeader';
import WorkspacePanelHeading from '../components/WorkspacePanelHeading';

const ClassicEditor = lazy(() => import('./DesignCustomPage'));

const tools = [
    ['select','선택','V',MousePointer2,'클릭해서 선택하고 드래그해서 이동하세요. Shift를 누르면 여러 개를 선택합니다.'],
    ['node','직접 선택','A',Spline,'패스를 클릭한 뒤 점이나 점 양옆의 핸들을 끌어 곡선을 조정하세요.'],
    ['pen','펜','P',PenTool,'클릭하면 꼭짓점, 누른 채 끌면 곡선입니다. 첫 점을 다시 누르면 닫힙니다.'],
    ['anchorAdd','점 추가','',CirclePlus,'패스의 윤곽선을 클릭해 곡선 모양을 유지한 채 앵커를 추가하세요.'],
    ['anchorRemove','점 삭제','',CircleMinus,'윤곽선의 기존 앵커를 클릭해 제거하세요.'],
    ['scissors','가위','C',Scissors,'닫힌 윤곽선을 클릭하면 패스가 열립니다. 열린 선을 자르면 두 패스로 나뉩니다.'],
    ['pencil','연필','N',Pencil,'드래그해서 자유선을 그리세요. 손을 떼면 선이 매끄럽게 정리됩니다.'],
    ['rect','사각형','M',Square,'대각선으로 드래그해서 사각형을 만드세요.'],
    ['ellipse','타원','L',Circle,'대각선으로 드래그해서 원이나 타원을 만드세요.'],
    ['star','별','',Star,'중심에서 바깥으로 끌어 별을 그리세요.'],
    ['polygon','다각형','',Hexagon,'오른쪽 속성에서 변 개수를 고른 뒤, 중심에서 바깥으로 끌어 그리세요.'],
    ['line','직선','',Minus,'시작점에서 끝점까지 드래그하세요.'],
    ['text','문자','T',Type,'속성에 문구를 입력한 뒤 아트보드를 클릭하세요.'],
    ['dropper','스포이드','I',Pipette,'도형을 클릭해 면 색을 추출하세요. 다음 도형에 적용됩니다.'],
    ['hand','손 도구','H',Hand,'드래그해서 화면을 이동하세요. 배율 버튼으로 원래 보기로 돌아갑니다.'],
];
const transforms=[['duplicate','복제'],['delete','삭제'],['grow','크게'],['shrink','작게'],['rotate','15° 회전'],['flip','좌우 반전'],
    ['center','가운데 정렬'],['gradient','그라데이션'],['group','그룹'],['ungroup','그룹 해제']];

export default function VectorLabPage() {
    const [params]=useSearchParams(), id=params.get('designId'), number=params.get('version');
    const query=useQuery({queryKey:['design-document',id],queryFn:()=>getDesignDocument(id),enabled:Boolean(id),retry:false});
    const doc=id?query.data?.data:null, version=selectVersion(doc,number), source=vectorSource(version);
    if(id && query.isLoading) return <WorkshopNotice>디자인을 불러오는 중입니다.</WorkshopNotice>;
    if(!id && (params.has('character') || params.has('library') || params.get('editor')==='classic')) return <ClassicEditor/>;
    if(id && version && !source && (!number || Number(number)===version.versionNo)) {
        let legacy;
        try { legacy=JSON.parse(version.designJson); } catch { /* Missing or unreadable document. */ }
        if(!legacy?.editor && (legacy?.canvasJson || version.canvasJson)) return <ClassicEditor/>;
    }
    if(id && (!source?.scene || source.schemaVersion!==1 || (number && Number(number)!==version?.versionNo)))
        return <WorkshopNotice role="alert">해당 일러스트 버전을 열 수 없습니다. 로그인과 디자인을 확인해 주세요. <Link to="/mypage">마이페이지</Link></WorkshopNotice>;
    return <Workshop key={id? id+':'+version.versionNo:'new'} doc={doc} version={version} scene={source?.scene}/>;
}

function WorkshopNotice({ role = 'status', children }) {
    return <div className="page custom-workspace"><CustomWorkspaceHeader page="design"/>
        <div className="workspace-card" role={role}>{children}</div></div>;
}

function Workshop({doc,version,scene}) {
    const canvas = useRef(null), engine = useRef(null);
    const [ui,setUI] = useState(null);
    const [keepRatio, setKeepRatio] = useState(true);
    const [backdrop,setBackdrop] = useState('');
    const dialogOpen=useRef(false), initialScene=useRef(scene);
    const [loadError,setLoadError]=useState('');
    const action = cmd => engine.current?.command(cmd);
    const setting = (key,value) => engine.current?.setting(key,value);
    useEffect(()=>{
        try { engine.current=createVectorEngine(canvas.current,setUI,initialScene.current); }
        catch { queueMicrotask(()=>setLoadError('디자인 원본을 읽을 수 없습니다. 이 상태에서는 저장할 수 없습니다.')); }
        return ()=>{engine.current?.dispose();engine.current=null;};
    },[]);
    useEffect(()=>{
        const keydown=e=>{
            if(dialogOpen.current || e.isComposing || e.target.closest?.('input,textarea,select,[contenteditable="true"]') || e.altKey) return;
            const key=e.key.toLowerCase(), mod=e.ctrlKey||e.metaKey;
            const cmd=mod ? ({z:e.shiftKey?'redo':'undo',y:'redo',c:'copy',v:'paste',a:'all',d:'duplicate'})[key]
                : ({delete:'delete',backspace:'delete',escape:'cancel',enter:e.target===canvas.current?'finish':undefined})[key];
            if(cmd) {e.preventDefault();action(cmd);return;}
            const t=!mod && tools.find(([, ,k])=>k && k.toLowerCase()===key);
            if(t){e.preventDefault();engine.current?.setTool(t[0]);}
        };
        window.addEventListener('keydown',keydown); return ()=>window.removeEventListener('keydown',keydown);
    },[]);
    const active=tools.find(([id])=>id===ui?.tool) || tools[0];
    return <div className="page custom-workspace"><CustomWorkspaceHeader page="design"/>
        <section className="workspace-card vlab" aria-label="디자인 제작">
        <WorkspacePanelHeading title="디자인 제작" description="그리기 도구로 도안을 만들고, 속성과 레이어에서 세부 모양을 조정하세요.">
            <VectorSavePanel engine={engine} doc={doc} version={version} ready={Boolean(ui?.layers.length) && !loadError && !ui.drafting}
                onDialog={show=>{dialogOpen.current=show;}}/></WorkspacePanelHeading>
        {loadError && <p role="alert">{loadError}</p>}
        <div className="vlab-desk">
            <aside className="vlab-rail" aria-label="그리기 도구"><small>그리기 도구</small>{tools.map(([id,name,k,Icon])=>
                <button key={id} title={name+(k?' ('+k+')':'')} aria-label={name} aria-pressed={ui?.tool===id}
                    onClick={()=>engine.current?.setTool(id)}>{createElement(Icon,{size:19})}<span>{name}</span></button>)}</aside>
            <section className="vlab-board"><div className="vlab-bar"><b>작업 캔버스</b><div>
                <button aria-label="실행 취소" title="실행 취소" disabled={!ui?.undo} onClick={()=>action('undo')}><Undo2 size={16}/></button>
                <button aria-label="다시 실행" title="다시 실행" disabled={!ui?.redo} onClick={()=>action('redo')}><Redo2 size={16}/></button>
                <i/><button aria-label="축소" onClick={()=>action('zoomOut')}><ZoomOut size={16}/></button>
                <button title="화면 맞춤" aria-label="화면 맞춤" onClick={()=>action('fit')}>{ui?.zoom||100}%</button>
                <button aria-label="확대" onClick={()=>action('zoomIn')}><ZoomIn size={16}/></button></div></div>
                <CanvasBackdrop value={backdrop} onChange={setBackdrop}/>
                <div className="vlab-mat"><div className="vlab-sheet artboard-preview-surface" style={{ '--artboard-preview': backdrop || undefined }}>
                    <canvas ref={canvas} width={ART.width} height={ART.height} tabIndex="0" aria-label="벡터 아트보드" data-tool={ui?.tool}/></div></div>
                <div className="vlab-help"><b>{active[1]}</b><span>{active[4]}</span>
                    {ui?.drafting && <div><button onClick={()=>action('finish')}>열린 선 완료</button><button onClick={()=>action('close')}>패스 닫기</button><button onClick={()=>action('cancel')}>취소</button></div>}</div>
                <div className="vlab-foot"><span>720 × 420 PX{ui?.points!=null && ' / 앵커 '+ui.points+'개'}</span><span role="status">{ui?.message||'상품에 적용할 수 있는 벡터 원본'}</span></div>
            </section>
            <aside className="vlab-side"><section><h2>속성</h2>
                {ui?.size && <fieldset className="vlab-size">
                    <legend>선택한 레이어 크기</legend>
                    {['width', 'height'].map(axis => {
                        const dimension = Number(ui.size[axis].toFixed(2));
                        return <label key={axis}>{axis === 'width' ? '너비(px)' : '높이(px)'}
                            <input key={ui.size.id + ':' + dimension} type="number" step="any" min="0.01"
                                disabled={ui.size[axis] === 0} defaultValue={dimension}
                                onBlur={event => {
                                    const input = event.currentTarget;
                                    if (!input.validity.valid || !Number.isFinite(input.valueAsNumber)) input.value = dimension;
                                    else if (input.valueAsNumber !== dimension) engine.current?.resize(axis, input.valueAsNumber, keepRatio);
                                }}
                                onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}/>
                        </label>;
                    })}
                    <label><input type="checkbox" checked={keepRatio} onChange={event => setKeepRatio(event.target.checked)}/>비율 유지</label>
                </fieldset>}
                <div className="vlab-paints"><label>면 <input type="color" value={ui?.fill||PALETTE[3]} onChange={e=>setting('fill',e.target.value)}/></label>
                    <label><input type="checkbox" checked={Boolean(ui?.outline)} onChange={e=>setting('outline',e.target.checked)}/>테두리 사용</label></div>
                <div className="vlab-paints vlab-outline"><label>테두리 색 <input type="color" disabled={!ui?.outline} value={ui?.stroke||PALETTE[0]} onChange={e=>setting('stroke',e.target.value)}/></label>
                    <label>두께(px) <input type="number" min=".5" max="48" step=".5" disabled={!ui?.outline} key={ui?.weight} defaultValue={ui?.weight??3}
                        onBlur={e=>{const value=e.target.valueAsNumber;if(value>=.5 && value<=48) setting('weight',value);else e.target.value=ui.weight;}}
                        onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/></label></div>
                {(ui?.tool==='polygon'||ui?.polygonSelected) && <label className="vlab-sides">다각형 변 개수 <select value={ui.sides} onChange={e=>setting('sides',Number(e.target.value))}>
                    {Array.from({length:POLYGON_MAX-POLYGON_MIN+1},(_,i)=>i+POLYGON_MIN).map(n=><option key={n} value={n}>{n}개</option>)}</select></label>}
                <div className="vlab-swatches">{PALETTE.map(hex=><button key={hex} aria-label={'면 색 '+hex} title={hex} style={{background:hex}} onClick={()=>setting('fill',hex)}/>)}</div>
                <label className="vlab-text">문구<input type="text" maxLength="100" value={ui?.text||''} onChange={e=>setting('text',e.target.value)}/></label>
            </section><section><h2>도형 결합</h2>
                <label className="vlab-multi"><input type="checkbox" checked={Boolean(ui?.additive)} onChange={e=>setting('additive',e.target.checked)}/> 여러 개 선택 <strong>{ui?.selected||0}</strong></label>
                <div className="vlab-ops">{[['unite','합치기'],['subtract','앞 빼기'],['intersect','교차'],['exclude','겹침 제외']].map(([id,t])=>
                    <button key={id} disabled={!ui?.booleanReady} onClick={()=>action(id)}>{t}</button>)}</div>
                <p>닫힌 도형 두 개를 선택하세요. 빼기는 위에 놓인 도형을 도려냅니다.</p></section>
            <section><div className="vlab-layer-head"><h2><Layers size={16}/> 레이어</h2>
                <button aria-label="맨 뒤로" disabled={!ui?.selected} onClick={()=>action('back')}><ChevronDown size={16}/></button>
                <button aria-label="맨 앞으로" disabled={!ui?.selected} onClick={()=>action('front')}><ChevronUp size={16}/></button></div>
                <div className="vlab-layers">{ui?.layers.map(row=><button aria-pressed={row.active} key={row.id} onClick={e=>engine.current.select(row.id,e.shiftKey)}>{row.name}</button>)}
                    {!ui?.layers.length&&<p>아직 레이어가 없습니다.</p>}</div>
                <details><summary>변형·정렬 도구</summary><div className="vlab-ops">{transforms.map(([id,t])=><button key={id} disabled={!ui?.selected} onClick={()=>action(id)}>{t}</button>)}</div></details>
            </section></aside>
        </div><div className="vlab-note"><span>저장한 작업은 마이페이지의 내 디자인에서 다시 편집할 수 있습니다. <Link to="/custom/design?editor=classic">이미지로 새 디자인 만들기</Link></span>
            <button onClick={()=>action('blank')}><Plus size={14}/> 빈 아트보드</button><button disabled={!ui?.selected} onClick={()=>action('delete')}><Trash2 size={14}/> 선택 삭제</button></div>
    </section></div>;
}
