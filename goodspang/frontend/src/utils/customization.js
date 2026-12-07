export function buildCustomization(catalogId, options, layers, transforms) {
    return JSON.stringify({
        schemaVersion: 1,
        catalogId,
        options,
        layers: layers.map((layer) => ({
            aiDesignId: layer.design.aiDesignId,
            versionNo: layer.design.versionNo || 1,
            title: layer.design.title || '',
            previewImageUrl: layer.design.previewImageUrl || '',
            transform: transforms[layer.layerId] || layer.initialState || { x: 0, y: 0, scale: 1, rotation: 0 },
        })),
    });
}

export function readCustomization(value) {
    try {
        const parsed = JSON.parse(value);
        return parsed?.schemaVersion === 1 && parsed.options && typeof parsed.options === 'object' &&
            Array.isArray(parsed.layers) && parsed.layers.length > 0 && parsed.layers.every((layer) => layer?.transform && layer.aiDesignId) ? parsed : null;
    } catch { return null; }
}

export function productRequestEditPath(request, productDocuments) {
    const source = productDocuments.find(doc => doc.aiDesignId === request.aiDesignId);
    if (source) {
        const version = Number(request.designVersionNo);
        return source.editPath + (Number.isInteger(version) && version > 0 ? '&version=' + version : '');
    }
    return readCustomization(request.customizationJson)
        ? '/custom/product?customProductId=' + encodeURIComponent(request.customProductId)
        : null;
}
