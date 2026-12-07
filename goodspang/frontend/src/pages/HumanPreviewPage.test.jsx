import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, test, vi } from 'vitest';
import HumanPreviewPage from './HumanPreviewPage.jsx';
import { createDesignDocument, requestGpuRender, uploadDesignImage } from '../api/designApi';

vi.mock('../api/designApi', () => ({
    createDesignDocument: vi.fn(),
    getDesignDocument: vi.fn(),
    saveDesignVersion: vi.fn(),
    uploadDesignImage: vi.fn(),
    requestGpuRender: vi.fn(),
    getGpuRender: vi.fn(),
}));
vi.mock('../api/memberApi', () => ({ getMyInfo: vi.fn().mockResolvedValue({ data: { memberId: 1 } }) }));
vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [{ productId: 7, name: '반팔 티셔츠' }] }) }));
vi.mock('../utils/composeHumanArtwork', () => ({ composeHumanArtwork: vi.fn().mockResolvedValue(new File(['art'], 'composite.png', { type: 'image/png' })) }));

const viewer = vi.hoisted(() => ({ props: null }));
vi.mock('../components/test3d/HumanBaseViewer.jsx', () => ({
    default: (props) => {
        viewer.props = props;
        return <output data-testid="human-viewer">{props.modelType}</output>;
    },
}));

afterEach(cleanup);
const renderPage = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><HumanPreviewPage /></MemoryRouter>
</QueryClientProvider>);
const loaded = () => act(() => viewer.props.onStateChange({ phase: 'ready', triangles: 97894, shirtTriangles: 11038 }));

describe('independent human model preview', () => {
    test('switches models and materials without touching the original fitting draft', async () => {
        const user = userEvent.setup();
        localStorage.setItem('goodsboys:test3d-preview', 'existing-fitting-draft');
        renderPage();
        expect(viewer.props.modelType).toBe('male');
        expect(screen.getByRole('button', { name: '정면', exact: true })).toBeDisabled();
        loaded();
        await user.click(screen.getByRole('button', { name: /클레이/ }));
        await user.click(screen.getByRole('button', { name: '코발트 티셔츠 색상' }));
        await user.click(screen.getByRole('checkbox', { name: '와이어프레임' }));
        await user.click(screen.getByRole('button', { name: /여성형/ }));
        expect(viewer.props).toMatchObject({ modelType: 'female', color: '#bd876b', shirtColor: '#3458e8', wireframe: true });
        await user.upload(screen.getByLabelText(/그래픽 업로드/), new File(['mock artwork'], 'new-print.png', { type: 'image/png' }));
        expect(await screen.findByText('new-print.png')).toBeInTheDocument();
        expect(viewer.props.designImage).toMatch(/^data:image\/png;base64,/);
        expect(screen.getByRole('button', { name: /여성형/ })).toHaveAttribute('aria-pressed', 'true');
        expect(localStorage.getItem('goodsboys:test3d-preview')).toBe('existing-fitting-draft');
        expect(screen.getByRole('link', { name: /기존 의류 스튜디오/ })).toHaveAttribute('href', '/test3d#customize');
        localStorage.removeItem('goodsboys:test3d-preview');
    });

    test('supports full-body, camera commands, zoom and stopping automatic rotation', async () => {
        const user = userEvent.setup();
        renderPage();
        loaded();
        await user.click(screen.getByRole('button', { name: '전신' }));
        await user.click(screen.getByRole('checkbox', { name: '자동 회전' }));
        expect(viewer.props.autoRotate).toBe(true);
        await user.click(screen.getByRole('button', { name: '측면', exact: true }));
        expect(viewer.props.cameraRequest).toEqual({ view: 'side', framing: 'full' });
        expect(viewer.props.autoRotate).toBe(false);
        await user.click(screen.getByRole('button', { name: '모델 확대' }));
        expect(viewer.props.cameraRequest.zoom).toBe(.8);
        await user.click(screen.getByRole('button', { name: /시점 초기화/ }));
        expect(viewer.props.cameraRequest).toEqual({ view: 'quarter', framing: 'upper' });
    });

    test('shows a recoverable error instead of silently falling back to the old mannequin', async () => {
        const user = userEvent.setup();
        renderPage();
        act(() => viewer.props.onStateChange({ phase: 'error', message: '모델 파일을 찾을 수 없습니다.' }));
        expect(screen.getByRole('alert')).toHaveTextContent('모델 파일을 찾을 수 없습니다.');
        expect(screen.getByRole('button', { name: '모델 확대' })).toBeDisabled();
        await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
        expect(viewer.props.attempt).toBe(1);
        loaded();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByText(/11,038 shirt triangles/)).toBeInTheDocument();
    });

    test('saves the artwork and model settings as a design document', async () => {
        const user = userEvent.setup();
        uploadDesignImage
            .mockResolvedValueOnce({ data: { imageUrl: 'https://example.test/source.png' } })
            .mockResolvedValueOnce({ data: { imageUrl: 'https://example.test/print.png' } });
        createDesignDocument.mockResolvedValue({ data: { aiDesignId: 'saved-1' } });
        renderPage();
        await user.upload(screen.getByLabelText(/그래픽 업로드/), new File(['art'], 'art.png', { type: 'image/png' }));
        await screen.findByText('art.png');
        await user.click(screen.getByRole('button', { name: '디자인 저장' }));
        expect(await screen.findByText('디자인을 저장했습니다.')).toBeInTheDocument();
        expect(createDesignDocument).toHaveBeenCalledWith(expect.objectContaining({
            productId: 7,
            previewImageUrl: 'https://example.test/print.png',
            designJson: expect.stringContaining('"mode":"human-preview"'),
        }));
    });

    test('saves the current design before requesting an RTX 6000 render', async () => {
        const user = userEvent.setup();
        uploadDesignImage
            .mockResolvedValueOnce({ data: { imageUrl: '/api/uploads/design/source.png' } })
            .mockResolvedValueOnce({ data: { imageUrl: '/api/uploads/design/composite.png' } });
        createDesignDocument.mockResolvedValue({ data: { aiDesignId: 'saved-2' } });
        requestGpuRender.mockResolvedValue({ id: 'job-1', status: 'QUEUED', resultUrl: null });
        renderPage();
        await user.upload(screen.getByLabelText(/그래픽 업로드/), new File(['art'], 'art.png', { type: 'image/png' }));
        await screen.findByText('art.png');
        await user.click(screen.getByRole('button', { name: 'RTX 6000 고화질 이미지 만들기' }));
        expect(await screen.findByText('RTX 6000에서 이미지를 렌더링 중입니다.')).toBeInTheDocument();
        expect(requestGpuRender).toHaveBeenCalledWith(expect.any(String), 'quarter');
        expect(createDesignDocument.mock.invocationCallOrder.at(-1)).toBeLessThan(requestGpuRender.mock.invocationCallOrder.at(-1));
    });
});
