import './CanvasBackdrop.css';

const presets = [['', '체크무늬'], ['#ffffff', '흰색'], ['#40454d', '차콜']];

export default function CanvasBackdrop({ value, onChange }) {
    return <div className="canvas-backdrop" role="group" aria-label="작업 배경">
        <strong>작업 배경</strong>
        {presets.map(([color, label]) => <button type="button" key={label} aria-label={label + ' 배경'}
            title={label + ' 배경'} aria-pressed={value === color} onClick={() => onChange(color)}>
            <i aria-hidden="true" className="artboard-preview-surface" style={{ '--artboard-preview': color || undefined }}/>
        </button>)}
        <label title="배경색 직접 선택"><input type="color" aria-label="배경색 직접 선택"
            value={value || '#888888'} onChange={e => onChange(e.target.value)}/>직접 선택</label>
        <small>화면에만 적용</small>
    </div>;
}
