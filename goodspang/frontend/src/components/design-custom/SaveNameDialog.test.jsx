import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SaveNameDialog from './SaveNameDialog.jsx';

function setup(overrides = {}) {
    const props = { isOpen: true, saveDialogMode: 'save', saveNameInput: '내 디자인',
        isSaving: false, onCancel: vi.fn(), onChangeName: vi.fn(), onKeyDown: vi.fn(), onConfirm: vi.fn(), ...overrides };
    render(<SaveNameDialog {...props} />);
    return { ...props, backdrop: screen.getByRole('dialog').parentElement };
}

describe('save dialog interactions', () => {
    it('keeps the dialog open when a text-selection drag ends on the backdrop', () => {
        const { backdrop, onCancel } = setup();
        fireEvent.mouseDown(screen.getByRole('textbox'));
        fireEvent.mouseUp(backdrop);
        fireEvent.click(backdrop);
        expect(onCancel).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    it('closes when a new press starts on the backdrop', () => {
        const { backdrop, onCancel } = setup();
        fireEvent.mouseDown(backdrop);
        expect(onCancel).toHaveBeenCalledOnce();
    });
    it('accepts name changes and confirms without closing via the backdrop', () => {
        const { onChangeName, onConfirm, onCancel } = setup();
        fireEvent.change(screen.getByRole('textbox'), { target: { value: '새 이름' } });
        fireEvent.click(screen.getByRole('button', { name: '저장' }));
        expect(onChangeName).toHaveBeenCalledOnce();
        expect(onConfirm).toHaveBeenCalledOnce();
        expect(onCancel).not.toHaveBeenCalled();
    });
    it('prevents closing and resubmitting while a save is in progress', () => {
        const { backdrop, onCancel, onConfirm } = setup({ isSaving: true });
        fireEvent.mouseDown(backdrop);
        fireEvent.click(screen.getByRole('button', { name: '저장 중...' }));
        expect(onCancel).not.toHaveBeenCalled();
        expect(onConfirm).not.toHaveBeenCalled();
    });
});
