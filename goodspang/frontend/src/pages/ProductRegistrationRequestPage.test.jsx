import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import ProductRegistrationRequestPage from './ProductRegistrationRequestPage.jsx';
import { createCustomProductFromDesign, getDesignDocuments } from '../api/designApi';
import { getProducts } from '../api/productApi';

vi.mock('../api/designApi', () => ({
    createCustomProductFromDesign: vi.fn(),
    getDesignDocuments: vi.fn().mockResolvedValue({ data: [{
        aiDesignId: 'human-1', productId: 7,
        versions: [{ versionNo: 1, designJson: '{"mode":"human-preview","designName":"3D 티셔츠"}', previewImageUrl: '/art.png' }],
    }] }),
}));
vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [{ productId: 7, name: '반팔 티셔츠' }] }) }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({ memberId: 1 }) }));

describe('ProductRegistrationRequestPage', () => {
    for(const selected of [1,99]) test('uses the exact saved vector version for registration: '+selected, async()=>{
        getDesignDocuments.mockResolvedValueOnce({data:[{aiDesignId:'d',versions:[1,2].map(n=>({versionNo:n,designJson:JSON.stringify({mode:'design',designName:'도안 '+n}),previewImageUrl:'/v'+n+'.png'}))}]});
        getProducts.mockResolvedValueOnce({data:[{productId:7,name:'디자인 요청 기본 상품'}]});
        render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/product-registration/request?tab=design&designId=d&version='+selected]}><ProductRegistrationRequestPage/></MemoryRouter></QueryClientProvider>);
        const submit=screen.getByRole('button',{name:'디자인 등록 신청하기'});
        if(selected===99){
            expect(await screen.findByRole('alert')).toHaveTextContent('버전을 불러오지 못했습니다');
            expect(submit).toBeDisabled(); return;
        }
        expect(await screen.findByRole('img',{name:'도안 1'})).toHaveAttribute('src','/v1.png');
        const notice=vi.spyOn(window,'alert').mockImplementation(()=>{});
        try {fireEvent.click(submit);await waitFor(()=>expect(createCustomProductFromDesign).toHaveBeenCalledWith(expect.objectContaining({aiDesignId:'d',currentVersionNo:1,productId:7,previewImageUrl:'/v1.png'})));}
        finally {notice.mockRestore();}
    });
    test('offers a saved human preview as a product registration design', async () => {
        render(<QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={['/product-registration/request?tab=product&designId=human-1']}>
                <ProductRegistrationRequestPage />
            </MemoryRouter>
        </QueryClientProvider>);

        expect(await screen.findByRole('option', { name: '3D 티셔츠' })).toBeInTheDocument();
        expect(screen.getByLabelText('디자인 선택')).toHaveValue('human-1');
        expect(screen.getByRole('button', { name: '상품 등록 신청하기' })).toBeEnabled();
    });
});
