import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import HomePage from './HomePage';
vi.mock('../api/productApi', () => ({ getProducts: async () => ({ data: [] }) }));
vi.mock('../api/designerApi', () => ({ getDesigners: async () => ({ data: [] }) }));
function Location() { const location = useLocation(); return <output>{location.pathname}{location.search}</output>; }
test('home hero shows the custom goods message and opens the product editor', async () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><HomePage /><Location /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('굿즈 만들기');
    await userEvent.click(screen.getByRole('button', { name: '내 굿즈 만들기' }));
    expect(screen.getByText('/custom/product')).toBeVisible();
});
test('home Design category opens the approved design catalog', async () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><HomePage /><Location /></MemoryRouter></QueryClientProvider>);
    await userEvent.click(screen.getByRole('button', { name: /Design.*디자이너의 개성/ }));
    expect(screen.getByText('/goods?category=design')).toBeVisible();
});
test('home designer button opens the designer directory', async () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><HomePage /><Location /></MemoryRouter></QueryClientProvider>);
    await userEvent.click(screen.getByRole('button', { name: '디자이너 모두보기' }));
    expect(screen.getByText('/designers')).toBeVisible();
});
