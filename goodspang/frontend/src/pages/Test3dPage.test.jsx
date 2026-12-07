import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import Test3dPage from './Test3dPage';

vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('../components/test3d/TorsoViewer.jsx', () => ({
    default: ({ modelType, bodyBuild, shirtColor, placement, rotation }) => (
        <output data-testid="fitting-preview">{JSON.stringify({ modelType, bodyBuild, shirtColor, placement, rotation })}</output>
    ),
}));

const key = 'goodsboys:test3d-preview';
const renderPage = () => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><Test3dPage /></MemoryRouter>
    </QueryClientProvider>
);
const preview = () => JSON.parse(screen.getByTestId('fitting-preview').textContent);

describe('human fitting model selection', () => {
    beforeEach(() => localStorage.clear());
    afterEach(cleanup);

    test('switches model while retaining color, print placement and pose, then saves model metadata', async () => {
        const user = userEvent.setup();
        renderPage();
        await user.click(screen.getByRole('button', { name: 'Coral 색상' }));
        await user.selectOptions(screen.getByLabelText('인쇄 위치'), 'right');
        await user.click(screen.getByRole('button', { name: /측면/ }));
        const before = preview();
        await user.click(screen.getByRole('button', { name: '여성형', exact: true }));
        expect(preview()).toEqual({ ...before, modelType: 'female' });
        expect(screen.getByRole('button', { name: '여성형', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await user.click(screen.getByRole('button', { name: /이 설정으로 미리보기 저장/ }));
        expect(JSON.parse(localStorage.getItem(key))).toMatchObject({ version: 3, modelAssetVersion: 'fitting-v1', modelType: 'female', bodyBuild: 'regular', shirtColor: 'coral', placement: 'right' });
        await user.click(screen.getByRole('button', { name: '남성형', exact: true }));
        expect(screen.queryByRole('link', { name: /이어서 작업/ })).not.toBeInTheDocument();
        expect(preview().modelType).toBe('male');
    });

    test.each([
        ['{"version":2,"modelType":"female"}', 'female'],
        ['{"version":1}', 'male'],
        ['invalid JSON', 'male'],
        ['{"modelType":"unknown"}', 'male'],
    ])('restores saved model safely: %s', (saved, expected) => {
        localStorage.setItem(key, saved);
        renderPage();
        expect(preview().modelType).toBe(expected);
    });

    test('restores the complete saved configuration and marks it stale after a change', async () => {
        localStorage.setItem(key, JSON.stringify({
            version: 3, modelAssetVersion: 'fitting-v1', modelType: 'female', productId: '910001',
            preset: 'night', shirtColor: 'cobalt', placement: 'back', size: 'XL',
            rotation: { x: -6, y: -32 }, pose: 'three-quarter',
            designImage: 'data:image/png;base64,design', shirtImage: 'data:image/png;base64,shirt',
            splineUrl: 'https://my.spline.design/example',
        }));
        const user = userEvent.setup();
        renderPage();
        expect(preview()).toEqual({ modelType: 'female', bodyBuild: 'regular', shirtColor: '#3458e8', placement: 'back', rotation: { x: -6, y: -32 } });
        expect(screen.getByRole('combobox', { name: '인쇄 위치' })).toHaveValue('back');
        expect(screen.getByRole('combobox', { name: '사이즈' })).toHaveValue('XL');
        expect(screen.getByRole('link', { name: /이어서 작업/ })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Black 색상' }));
        expect(screen.queryByRole('link', { name: /이어서 작업/ })).not.toBeInTheDocument();
    });

    test('disables model selection for external Spline scenes', async () => {
        renderPage();
        await userEvent.click(screen.getByRole('button', { name: 'Spline', exact: true }));
        expect(screen.getByRole('button', { name: '여성형', exact: true })).toBeDisabled();
        expect(screen.queryByTestId('fitting-preview')).not.toBeInTheDocument();
    });

    test('changes body build while keeping the selected model and design settings', async () => {
        const user = userEvent.setup();
        renderPage();
        await user.click(screen.getByRole('button', { name: '통통', exact: true }));
        expect(preview()).toMatchObject({ modelType: 'male', bodyBuild: 'curvy' });
        expect(screen.getByRole('button', { name: '통통', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await user.click(screen.getByRole('button', { name: /이 설정으로 미리보기 저장/ }));
        expect(JSON.parse(localStorage.getItem(key))).toMatchObject({ bodyBuild: 'curvy' });
    });
});
