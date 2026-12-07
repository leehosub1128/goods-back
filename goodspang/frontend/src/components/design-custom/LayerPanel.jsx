const LayerPanel = ({
    layers,
    selectedLayerId,
    layerName,
    dragOverLayerId,
    onLayerNameChange,
    onLayerNameBlur,
    onLayerNameKeyDown,
    onMoveLayerUp,
    onMoveLayerDown,
    onSelectLayer,
    onLayerDragStart,
    onLayerDragOver,
    onLayerDrop,
    onLayerDragEnd,
    getLayerIcon,
}) => {
    return (
        <div className="side-panel-block">
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '12px',
                }}
            >
                <h3 style={{ margin: 0 }}>레이어</h3>

                <div style={{ display: 'flex', gap: '8px' }}>
                    <button type="button" className="toolbar-icon-button" onClick={onMoveLayerUp} title="레이어 위로">
                        ↑
                    </button>

                    <button type="button" className="toolbar-icon-button" onClick={onMoveLayerDown} title="레이어 아래로">
                        ↓
                    </button>
                </div>
            </div>

            <label>레이어 이름</label>
            <input
                type="text"
                className="custom-input"
                value={layerName}
                onChange={onLayerNameChange}
                onBlur={onLayerNameBlur}
                onKeyDown={onLayerNameKeyDown}
                placeholder="선택한 레이어 이름"
                disabled={!selectedLayerId}
            />

            {layers.length === 0 ? (
                <div className="empty-layer-box">
                    <p>아직 추가된 요소가 없습니다.</p>
                </div>
            ) : (
                <div className="layer-list">
                    {layers.map((layer) => (
                        <button
                            key={layer.id}
                            type="button"
                            draggable
                            className={`layer-item ${selectedLayerId === layer.id ? 'active' : ''} ${dragOverLayerId === layer.id ? 'drag-over' : ''}`}
                            onClick={() => onSelectLayer(layer.id)}
                            onDragStart={() => onLayerDragStart(layer.id)}
                            onDragOver={(event) => onLayerDragOver(event, layer.id)}
                            onDrop={() => onLayerDrop(layer.id)}
                            onDragEnd={onLayerDragEnd}
                        >
                            <div className="layer-item-left">
                                <span className="layer-icon">{getLayerIcon(layer.type)}</span>
                                <span>{layer.name}</span>
                            </div>
                            <div className="layer-item-right">
                                <small>{layer.type}</small>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default LayerPanel;
