import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import VersionBrowser from './VersionBrowser';

it('접힌 목록을 열어 버전을 선택하고 다시 접을 수 있다', () => {
    const onSelect=vi.fn();
    const {container}=render(<VersionBrowser versions={[{versionNo:2},{versionNo:1}]} onSelect={onSelect}/>);
    const details=container.querySelector('details');
    const summary=screen.getByText('변형 · 버전 보기').closest('summary');
    expect(details.open).toBe(false);
    fireEvent.click(summary);
    expect(details.open).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:/버전 1 불러오기/}));
    expect(onSelect).toHaveBeenCalledWith(1);
    fireEvent.click(summary);
    expect(details.open).toBe(false);
});
