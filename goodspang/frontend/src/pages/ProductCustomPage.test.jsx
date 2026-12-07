import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, test, vi } from 'vitest';
import ProductCustomPage from './ProductCustomPage.jsx';
import { createCustomProductFromDesign, createDesignDocument, uploadDesignImage } from '../api/designApi';
import { getProducts } from '../api/productApi';
import { fireEvent } from '@testing-library/react';

vi.mock('../utils/composeProductArtwork', () => ({ composeProductArtwork: vi.fn(async () => new Blob(['print'])) }));

vi.mock('../api/designApi', () => ({
    createCustomProductFromDesign: vi.fn(),
    createDesignDocument: vi.fn(),
    getDesignDocument: vi.fn(),
    getMyCustomProducts: vi.fn().mockResolvedValue({ data: [] }),
    getDesignDocuments: vi.fn().mockResolvedValue({ data: [{
        aiDesignId: 'saved-product', productId: 7, versions: [{
            versionNo: 1,
            designJson: JSON.stringify({
                mode: 'product', catalogId: 'short-sleeve',
                variantSelections: { placement: 'back-center', size: 'l', fit: 'regular', color: 'blue' },
                layers: [
                    { sourceDesignId: 'art-1', imageUrl: 'https://example.test/one.png', x: .25, y: -.2, scale: 1.4, rotation: 30 },
                    { sourceDesignId: 'art-2', imageUrl: 'https://example.test/two.png', x: -.1, y: .3, scale: .7, rotation: -10 },
                ],
            }),
        }],
    }] }),
    resolveImageUrl: (url) => url,
    uploadDesignImage: vi.fn(),
}));
vi.mock('../api/orderApi', () => ({ getOrders: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [{ productId: 7, name: '반팔 티셔츠' }] }) }));
vi.mock('../api/memberApi', () => ({ getMyInfo: vi.fn() }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({ memberId: 1 }) }));
vi.mock('../components/product-custom/ProductBuildPanel.jsx', () => ({
    default: ({ previewProps, formProps }) => <div>
        <div className="product-design-overlay" />
        <button onClick={() => formProps.onVariantChange('color','green')}>그린 적용</button>
        <button onClick={() => formProps.onVariantChange('shape','keycap')}>키캡 적용</button>
        <button onClick={formProps.onSubmit}>제작 요청</button>
        <output data-testid="restored-product">{JSON.stringify({
            catalogId: formProps.catalogId,
            options: formProps.variantSelections,
            layers: previewProps.designLayers.map((layer) => layer.design.previewImageUrl),
            startScale: previewProps.designLayers[0]?.initialState?.scale,
            states: previewProps.layerStates,
        })}</output>
    </div>,
}));
vi.mock('../components/product-custom/SavedDesignPanel.jsx', () => ({ default: () => null }));
vi.mock('../components/product-custom/DesignLibraryModal.jsx', () => ({ default: () => null }));

afterEach(() => vi.restoreAllMocks());

describe('ProductCustomPage saved product', () => {
    test('submits a cap with the matched cap product, front panel, chosen color and purchased graphic', async () => {
        vi.spyOn(window, 'alert').mockImplementation(()=>{});
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(160);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(90);
        getProducts.mockResolvedValueOnce({data:[{productId:7,name:'반팔 티셔츠'},{productId:82,name:'무지 볼캡'}]});
        uploadDesignImage.mockResolvedValueOnce({data:{imageUrl:'/uploads/print.png'}});
        const client = new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
        client.setQueryData(['orders',1],{data:[{orderStatus:'PAID',payment:{paymentStatus:'PAID'},items:[{characterSlug:'letter-rabbit'}]}]});
        render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/custom/product?catalog=cap&character=letter-rabbit']}>
            <ProductCustomPage /></MemoryRouter></QueryClientProvider>);
        await waitFor(()=>expect(client.getQueryData(['products'])).toBeTruthy());
        fireEvent.click(screen.getByRole('button',{name:'그린 적용'}));
        fireEvent.click(screen.getByRole('button',{name:'제작 요청'}));
        await waitFor(()=>expect(createCustomProductFromDesign).toHaveBeenCalled());
        expect(JSON.parse(createDesignDocument.mock.calls[0][0].designJson)).toMatchObject({
            catalogId:'cap', productId:82, variantSelections:{placement:'front-panel',color:'green'},
            layers:[{imageUrl:'/orders/characters/letter-rabbit/artwork'}],
        });
    });
    test('saves the keycap shape against the base acrylic keyring rather than a retail keyring', async () => {
        vi.spyOn(window, 'alert').mockImplementation(() => {});
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(180);
        getProducts.mockResolvedValueOnce({data: [
            {productId: 18, name: '라일락 키캡 키링'}, {productId: 12, name: '아크릴 키링'},
        ]});
        uploadDesignImage.mockResolvedValueOnce({data: {imageUrl: '/uploads/keycap.png'}});
        const client = new QueryClient({defaultOptions: {queries: {staleTime: Infinity}}});
        client.setQueryData(['orders', 1], {data: [{orderStatus: 'PAID', payment: {paymentStatus: 'PAID'},
            items: [{characterSlug: 'letter-rabbit'}]}]});
        render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/custom/product?catalog=keyring&character=letter-rabbit']}>
            <ProductCustomPage /></MemoryRouter></QueryClientProvider>);
        await waitFor(() => expect(client.getQueryData(['products'])).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: '키캡 적용'}));
        fireEvent.click(screen.getByRole('button', {name: '제작 요청'}));
        await waitFor(() => expect(createCustomProductFromDesign).toHaveBeenCalledWith(expect.objectContaining({productId: 12})));
        expect(JSON.parse(createDesignDocument.mock.lastCall[0].designJson)).toMatchObject({
            catalogId: 'keyring', variantSelections: {shape: 'keycap'},
        });
        expect(JSON.parse(createCustomProductFromDesign.mock.lastCall[0].customizationJson).options.shape).toBe('keycap');
    });
    test.each([
        ['short-sleeve', 'letter-rabbit', ['/orders/characters/letter-rabbit/artwork']],
        ['long-sleeve', 'surf-penguin', ['/orders/characters/surf-penguin/artwork']],
        ['short-sleeve', 'book-owl', []],
        ['long-sleeve', 'unknown', []],
    ])('opens the requested shirt and prints only known artwork: %s %s', async (catalog, slug, layers) => {
        const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
        client.setQueryData(['orders', 1], { data: [{ orderStatus: 'PAID', payment: { paymentStatus: 'PAID' },
            items: ['letter-rabbit', 'surf-penguin'].map(characterSlug => ({ characterSlug })) }] });
        render(<QueryClientProvider client={client}>
            <MemoryRouter initialEntries={['/custom/product?catalog=' + catalog + '&character=' + slug]}><ProductCustomPage /></MemoryRouter>
        </QueryClientProvider>);
        const result = JSON.parse((await screen.findByTestId('restored-product')).textContent);
        expect(result.catalogId).toBe(catalog);
        expect(result.layers).toEqual(layers);
        if (layers.length) expect(result.startScale).toBe(.4);
    });
    test('restores saved layer order, positions, and options', async () => {
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
        render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <MemoryRouter initialEntries={['/custom/product?designId=saved-product']}>
                <ProductCustomPage />
            </MemoryRouter>
        </QueryClientProvider>);

        expect(await screen.findByText(/저장된 레이어와 상품 옵션을 불러왔습니다/)).toBeInTheDocument();
        await waitFor(() => {
            const restored = JSON.parse(screen.getByTestId('restored-product').textContent);
            expect(restored.catalogId).toBe('short-sleeve');
            expect(restored.options).toMatchObject({ placement: 'back-center', size: 'l', color: 'blue' });
            expect(restored.layers).toEqual(['https://example.test/one.png', 'https://example.test/two.png']);
            expect(restored.states['restored-saved-product-0']).toMatchObject({ x: 50, y: -20, scale: 1.4, rotation: 30 });
            expect(restored.states['restored-saved-product-1']).toMatchObject({ x: -20, y: 30, scale: .7, rotation: -10 });
        });
    });
});
