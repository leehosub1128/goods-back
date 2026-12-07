import { render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ProductPreviewPanel from './ProductPreviewPanel';

afterEach(() => vi.unstubAllGlobals());

it.each(['shirt','long-shirt','pants'])('keeps the %s blank until a layer is supplied', shape => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const base = { selectedCatalog: { previewShape: shape }, productPreviewClassName: 'shape-' + shape,
        layerStates: {}, setLayerStates: vi.fn(), variantSelections: { placement: 'front-center' } };
    const show = layers => <ProductPreviewPanel {...base} designLayers={layers} />;
    const { container, rerender } = render(show([]));
    const shell = container.querySelector('.product-apparel-artwork');
    const stage = shell.parentElement;
    expect(stage.style.clipPath).toBe('');
    expect(shell.querySelector('clipPath > path')).not.toBeNull();
    expect(shell.querySelector('path[fill^="var(--product-solid-color"]')).not.toBeNull();
    expect(shell.querySelector('image').getAttribute('href')).toMatch(/-plain\.jpg$/);
    expect(shell.querySelector('text,pattern,linearGradient')).toBeNull();
    expect(container.querySelector('.product-design-overlay')).toBeNull();
    rerender(show([{ layerId:'a', design: { title:'내 디자인', previewImageUrl:'/my-design.png' } }]));
    expect(container.querySelector('.product-design-overlay').parentElement.style.clipPath.replaceAll('"', ''))
        .toBe('url(#' + shell.querySelector('clipPath').id + ')');
    rerender(show([]));
    expect(container.querySelector('.product-design-overlay')).toBeNull();
    expect(container.querySelector('.product-apparel-artwork')).toBe(shell);
});
