import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { orderCharacter } from '../api/orderApi';
import { readDemoCart } from '../utils/demoCart';
import CharacterDesignPage from './CharacterDesignPage';

vi.mock('../hooks/useAuthUser', () => ({ useAuthUser: () => ({ memberId: 1 }) }));
vi.mock('../api/orderApi', () => ({ getOrders: vi.fn(), orderCharacter: vi.fn() }));

const visit = (slug, owns = false) => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(['orders', 1], { data: owns ? [{
        orderStatus: 'PAID', payment: { paymentStatus: 'PAID' }, items: [{ characterSlug: slug }],
    }] : [] });
    return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/designs/characters/' + slug]}>
        <Routes><Route path="/designs/characters/:slug" element={<CharacterDesignPage />} />
            <Route path="/cart" element={<h1>장바구니</h1>} /></Routes>
    </MemoryRouter></QueryClientProvider>);
};

it('opens the same design in the editor or on either blank shirt', () => {
    visit('surf-penguin', true);
    expect(screen.getByRole('img', { name: '레몬보드 펭귄' })).toHaveAttribute('src', '/images/characters/surf-penguin.png');
    for (const [name, url] of [
        ['디자인 편집하기', '/custom/design?character=surf-penguin'],
        ['반팔에 적용', '/custom/product?catalog=short-sleeve&character=surf-penguin'],
        ['긴팔에 적용', '/custom/product?catalog=long-sleeve&character=surf-penguin'],
    ]) expect(screen.getByRole('link', { name })).toHaveAttribute('href', url);
});

it('starts checkout instead of giving an unpurchased design to the editor', async () => {
    localStorage.clear();
    visit('surf-penguin');
    expect(screen.queryByRole('link', { name: '반팔에 적용' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '1,900원에 구매하기' }));
    expect(await screen.findByText('장바구니')).toBeVisible();
    expect(orderCharacter).not.toHaveBeenCalled();
    expect(readDemoCart(1)).toMatchObject([{characterSlug:'surf-penguin',digital:true,quantity:1,price:1900}]);
});

it('does not offer an unknown design for editing', () => {
    visit('not-a-design');
    expect(screen.getByRole('link', { name: '디자인 목록' })).toBeVisible();
    expect(screen.queryByText('디자인 편집하기')).toBeNull();
});
