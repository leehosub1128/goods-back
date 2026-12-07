import { useState } from 'react';
import { Link } from 'react-router-dom';
import HumanBaseViewer from './HumanBaseViewer.jsx';
import TorsoViewer from './TorsoViewer.jsx';

const VIEWS = ['front', 'quarter', 'side', 'back'];
const VIEW_LABELS = { front: '정면', quarter: '사선', side: '측면', back: '후면' };

export default function ProductFittingPreview() {
    const [previewMode, setPreviewMode] = useState('human');
    const [modelType, setModelType] = useState('male');
    const [modelState, setModelState] = useState('loading');
    const [humanState, setHumanState] = useState({ phase: 'loading' });
    const [rotation, setRotation] = useState({ x: -4, y: -8 });
    const [cameraRequest, setCameraRequest] = useState({ view: 'front', framing: 'shirt' });
    const rotate = (direction) => {
        if (previewMode === 'torso') {
            setRotation((current) => ({ ...current, y: current.y + direction * 45 }));
            return;
        }
        setCameraRequest((current) => ({ ...current,
            view: VIEWS[(VIEWS.indexOf(current.view) + direction + VIEWS.length) % VIEWS.length] }));
    };

    return (
        <section className="detail-fitting-preview" aria-label="상의 3D 형태 미리보기">
            <div className="detail-fitting-heading">
                <div>
                    <span>3D FIT PREVIEW</span>
                    <h2>착용 형태 미리보기</h2>
                </div>
                <Link to={previewMode === 'human' ? '/human-preview' : '/test3d#customize'}>큰 화면에서 보기 ↗</Link>
            </div>
            <div className="detail-fitting-modes" role="group" aria-label="미리보기 모델">
                <button type="button" aria-pressed={previewMode === 'human'} onClick={() => setPreviewMode('human')}>사람형</button>
                <button type="button" aria-pressed={previewMode === 'torso'} onClick={() => setPreviewMode('torso')}>토르소</button>
            </div>
            <div className="detail-fitting-stage">
                {previewMode === 'human' ? <>
                    <HumanBaseViewer modelType={modelType} color="#d4c8b7" shirtColor="#f8fafc" designImage=""
                        cameraRequest={cameraRequest} autoRotate={false} wireframe={false} attempt={0}
                        onStateChange={setHumanState} />
                    {humanState.phase !== 'ready' && <p className="detail-fitting-stage-status" role="status">
                        {humanState.phase === 'error' ? '인체 모델을 불러오지 못했습니다. 토르소를 선택해 주세요.' : '인체 모델을 불러오는 중...'}
                    </p>}
                </> : <TorsoViewer rotation={rotation} shirtColor="#f8fafc" placement="front"
                    modelType={modelType} onModelStateChange={setModelState} />}
                <div className="detail-fitting-rotation" role="group" aria-label="모델 회전">
                    <button type="button" aria-label="모델 왼쪽 회전" onClick={() => rotate(-1)}>←</button>
                    <span aria-live="polite">{previewMode === 'human' ? VIEW_LABELS[cameraRequest.view] : `${rotation.y + 8}°`}</span>
                    <button type="button" aria-label="모델 오른쪽 회전" onClick={() => rotate(1)}>→</button>
                </div>
            </div>
            <div className="detail-fitting-body-types" role="group" aria-label="모델 유형">
                <button type="button" aria-pressed={modelType === 'male'} onClick={() => setModelType('male')}>남성형</button>
                <button type="button" aria-pressed={modelType === 'female'} onClick={() => setModelType('female')}>여성형</button>
            </div>
            <div className="detail-fitting-footer">
                <p>{previewMode === 'torso' && modelState === 'fallback' ? '기본 토르소로 표시 중입니다. ' : ''}기본 반팔 시안이며 실제 상품 디자인·색상·사이즈와 다를 수 있습니다.</p>
            </div>
        </section>
    );
}
