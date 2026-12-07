import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import AddressManagePage from './AddressManagePage';
import { getMemberAddresses } from '../api/memberApi';

const { notify } = vi.hoisted(() => ({ notify: vi.fn() }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({ memberId: 1 }) }));
vi.mock('../hooks/useModal.jsx', () => ({ useModal: () => ({ alert: notify }) }));
vi.mock('../api/memberApi', () => ({
    getMemberAddresses: vi.fn(), createMemberAddress: vi.fn(),
    updateMemberAddress: vi.fn(), deleteMemberAddress: vi.fn(),
}));

const openPage = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><AddressManagePage /></MemoryRouter>
</QueryClientProvider>);

test('does not mistake an address lookup failure for an empty address book', async () => {
    getMemberAddresses.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [] });
    openPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('배송지를 불러오지 못했습니다');
    expect(screen.getByRole('button', { name: '배송지 등록', exact: true })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(await screen.findByText('아직 등록된 배송지가 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '배송지 등록', exact: true })).toBeEnabled();
});

test('can load a fresh postcode script after an initial network failure', async () => {
    getMemberAddresses.mockResolvedValue({ data: [] });
    openPage();
    const script = () => document.querySelector('script[src*="postcode.v2.js"]');
    await userEvent.click(await screen.findByRole('button', { name: '우편번호 찾기' }));
    const first = script();
    fireEvent.error(first);
    await waitFor(() => expect(notify).toHaveBeenCalled());
    expect(first.isConnected).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: '우편번호 찾기' }));
    const open = vi.fn();
    try {
        vi.stubGlobal('daum', { Postcode: class { open = open; } });
        fireEvent.load(script());
        await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    } finally {
        script()?.remove();
        vi.unstubAllGlobals();
    }
});
