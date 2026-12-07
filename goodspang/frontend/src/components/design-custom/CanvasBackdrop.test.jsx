import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import CanvasBackdrop from './CanvasBackdrop';

it('배경 프리셋과 직접 고른 색을 구분하고 체크무늬로 되돌린다', () => {
    function View() {
        const [value,setValue] = useState('');
        return <CanvasBackdrop value={value} onChange={setValue}/>;
    }
    render(<View/>);
    const checker = screen.getByRole('button',{name:'체크무늬 배경'});
    const dark = screen.getByRole('button',{name:'차콜 배경'});
    expect(checker).toHaveAttribute('aria-pressed','true');
    fireEvent.click(dark);
    expect(dark).toHaveAttribute('aria-pressed','true');
    const custom = screen.getByLabelText('배경색 직접 선택');
    fireEvent.change(custom,{target:{value:'#423356'}});
    expect(custom).toHaveValue('#423356');
    expect(dark).toHaveAttribute('aria-pressed','false');
    fireEvent.click(checker);
    expect(checker).toHaveAttribute('aria-pressed','true');
});
