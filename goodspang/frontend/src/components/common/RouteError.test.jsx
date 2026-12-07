import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import RouteError from './RouteError.jsx';

describe('route error recovery', () => {
    it('offers a home link for missing pages', async () => {
        const router = createMemoryRouter([{ path: '/', element: <div>Home</div>, errorElement: <RouteError /> }],
            { initialEntries: ['/missing'] });
        render(<RouterProvider router={router} />);
        expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '홈으로 이동' })).toHaveAttribute('href', '/');
    });
    it('does not reveal internal error details and warns before refreshing', async () => {
        const router = createMemoryRouter([{ path: '/', loader: () => { throw new Error('private-stack-detail'); },
            element: <div>Home</div>, errorElement: <RouteError />, hydrateFallbackElement: <div>Loading</div> }]);
        render(<RouterProvider router={router} />);
        expect(await screen.findByRole('heading', { name: '화면을 불러오지 못했어요' })).toBeInTheDocument();
        expect(screen.queryByText('private-stack-detail')).not.toBeInTheDocument();
        expect(screen.getByText(/저장하지 않은 작업/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '새로고침' })).toBeInTheDocument();
    });
});
