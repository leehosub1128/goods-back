import { useId, useState } from 'react';
import { casePlates, defaultCasePlate } from '../data/phonePackshots';
import { CaseImage } from './ProductPhoto';


export default function PhoneCasePreview({ print, name, model, onChange, children }) {
    const id = useId();
    const [original, setOriginal] = useState(false);
    if (!print) return children;
    const plate = casePlates.find(p => p.id === model) || defaultCasePlate;
    return <div className="case-preview">
        {original ? children : <CaseImage className="case-preview-image" plate={plate} print={print} name={name} />}
        <div className="case-preview-controls">
            <label htmlFor={id}>케이스 기종</label>
            <select id={id} value={model} onChange={event => { setOriginal(false); onChange(event.target.value); }}>
                <option value="" disabled>기종 선택</option>
                {casePlates.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <small>{model ? plate.label : '기본 예시: ' + defaultCasePlate.label} · 유사한 카메라 배열은 대표 목업으로 표시합니다.</small>
            <button type="button" aria-pressed={original} onClick={() => setOriginal(!original)}>
                {original ? '휴대폰 착용 모습 보기' : '원본 사진 보기'}
            </button>
        </div>
    </div>;
}
