import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { getDesignDocument } from '../api/designApi';
import DesignVersionPage from './DesignVersionPage';
vi.mock('../api/designApi', () => ({ getDesignDocument: vi.fn() }));
it('previews the chosen old version and applies that version to the product link', async () => {
    getDesignDocument.mockResolvedValue({ data: { aiDesignId: 'doc-1', latestVersionNo: 2, versions: [
        { versionNo: 1, previewImageUrl: '/original.png', canvasJson:'{}' }, { versionNo: 2, variantName: '파랑', previewImageUrl: '/blue.png',designJson:'{"editor":"vector-lab"}' },
    ] } });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/mypage/designs/doc-1?version=1']}><Routes><Route path="/mypage/designs/:designId" element={<DesignVersionPage />} /></Routes></MemoryRouter>
    </QueryClientProvider>);
    expect(await screen.findByAltText('선택한 버전 미리보기')).toHaveAttribute('src', '/original.png');
    expect(screen.getByRole('link',{name:'이 버전에서 편집 계속하기'})).toHaveAttribute('href','/custom/design?designId=doc-1&version=1');
    const summary = screen.getByText('변형 · 버전 보기').closest('summary');
    expect(summary).toHaveTextContent('2');
    await userEvent.click(summary);
    await userEvent.click(screen.getByRole('button', { name: '파랑 버전 2 불러오기' }));
    expect(screen.getByAltText('선택한 버전 미리보기')).toHaveAttribute('src', '/blue.png');
    expect(screen.getByRole('link', { name: '이 버전을 상품에 적용' })).toHaveAttribute('href', '/custom/product?designId=doc-1&version=2');
    expect(screen.getByRole('link',{name:'이 버전에서 편집 계속하기'})).toHaveAttribute('href','/custom/design?designId=doc-1&version=2');
});
