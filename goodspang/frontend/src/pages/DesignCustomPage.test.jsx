import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Rect } from 'fabric';
import DesignCustomPage from './DesignCustomPage';
import { getDesignDocument } from '../api/designApi';

const state = vi.hoisted(() => ({ canvas: null }));
vi.mock('fabric', async (importOriginal) => ({
    ...await importOriginal(),
    PencilBrush: class {},
    Canvas: class {
        objects = [];
        handlers = {};
        constructor() { state.canvas = this; }
        getObjects() { return this.objects; }
        add(object) { this.objects.push(object); }
        getActiveObject() { return this.active; }
        setActiveObject(object) { this.active = object; }
        discardActiveObject() { this.active = null; }
        forEachObject(callback) { this.objects.forEach(callback); }
        on(name, handler) { this.handlers[name] = handler; }
        off() {}
        requestRenderAll() {}
        renderAll() {}
        async loadFromJSON(json) {
            const data = typeof json === 'string' ? JSON.parse(json) : json;
            this.objects = await Promise.all(data.objects.map((object) => Rect.fromObject(object)));
            this.active = null;
        }
        dispose() {}
        toJSON() { return { objects: this.objects.map((object) => object.toObject()) }; }
    },
}));
vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('../api/designApi', async importOriginal => ({ ...await importOriginal(), getDesignDocument: vi.fn() }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({}), saveLoginRedirect: vi.fn() }));
vi.mock('../hooks/useModal.jsx', () => ({ useModal: () => ({ alert: vi.fn() }) }));

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }));
afterEach(() => vi.unstubAllGlobals());

const openEditor = (path = '/custom/design') => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[path]}>
            <DesignCustomPage />
            {path.includes('?') && <Link to="/custom/design">문서 닫기</Link>}
        </MemoryRouter>
    </QueryClientProvider>
);

test('opacity requires a selection and persists zero without changing other layers', async () => {
    openEditor();
    expect(screen.getByRole('slider', { name: /레이어 불투명도/ })).toBeDisabled();
    const selected = new Rect({ width: 100, height: 100, opacity: .4, fill: '#000000' });
    const other = new Rect({ width: 100, height: 100, opacity: .8 });
    act(() => {
        state.canvas.objects = [selected, other];
        state.canvas.setActiveObject(selected);
        state.canvas.handlers['selection:created']();
    });
    const slider = screen.getByRole('slider', { name: /레이어 불투명도/ });
    expect(slider).toHaveValue('40');
    fireEvent.change(slider, { target: { value: '0' } });
    expect(selected.opacity).toBe(0);
    expect(other.opacity).toBe(.8);
    const restored = await Rect.fromObject(selected.toObject());
    expect(restored.opacity).toBe(0);
    expect(screen.getByRole('slider', { name: /레이어 불투명도/ })).toHaveValue('0');
});

test('bucket mode prevents dragging and changing its color does not recolor the selection', () => {
    openEditor();
    const selected = new Rect({ width: 10, height: 10, fill: '#000000' });
    act(() => {
        state.canvas.objects = [selected];
        state.canvas.setActiveObject(selected);
        state.canvas.handlers['selection:created']();
    });
    fireEvent.click(screen.getByRole('button', { name: '색 채우기' }));
    expect(state.canvas.skipTargetFind).toBe(false);
    expect(selected.selectable).toBe(false);
    fireEvent.change(screen.getByLabelText('채우기 색상'), { target: { value: '#ff0000' } });
    expect(selected.fill).toBe('#000000');
    fireEvent.click(screen.getByTitle('선택'));
    expect(state.canvas.skipTargetFind).toBe(false);
    expect(selected.selectable).toBe(true);
});

test('bucket edits the clicked layer in place and undo restores its fill', async () => {
    openEditor();
    const selected = new Rect({ width: 100, height: 100, fill: '#000000', opacity: .5 });
    const other = new Rect({ width: 10, height: 10, fill: '#00ff00' });
    act(() => {
        state.canvas.objects = [selected, other];
        state.canvas.setActiveObject(selected);
        state.canvas.handlers['object:modified']();
    });
    const id = selected.customId;
    fireEvent.click(screen.getByRole('button', { name: '색 채우기' }));
    fireEvent.change(screen.getByLabelText('채우기 색상'), { target: { value: '#ff0000' } });
    act(() => state.canvas.handlers['mouse:down']({ target: selected, scenePoint: { x: 10, y: 10 } }));
    expect(state.canvas.objects).toEqual([selected, other]);
    expect(selected.customId).toBe(id);
    expect(selected.fill).toBe('#ff0000');
    expect(selected.opacity).toBe(.5);
    expect(other.fill).toBe('#00ff00');
    const restored = await Rect.fromObject(selected.toObject());
    expect(restored.fill).toBe('#ff0000');
    await act(async () => fireEvent.click(screen.getByTitle('실행 취소 Ctrl+Z')));
    expect(state.canvas.objects).toHaveLength(2);
    expect(state.canvas.objects[0].fill).toBe('#000000');
});

test('bucket clicking empty space never creates a layer', () => {
    openEditor();
    fireEvent.click(screen.getByRole('button', { name: '색 채우기' }));
    act(() => state.canvas.handlers['mouse:down']({ scenePoint: { x: 10, y: 10 } }));
    expect(state.canvas.objects).toHaveLength(0);
    expect(screen.getByText(/빈 배경에는 레이어를 추가하지 않습니다/)).toBeInTheDocument();
});

test('keeps the original canvas and its drawing handlers when editing style and undoing', async () => {
    openEditor();
    const canvas = state.canvas;
    const down = canvas.handlers['mouse:down'];
    fireEvent.click(screen.getByTitle('각진 사각형 도구'));
    const color = screen.getByLabelText('채우기 색상');
    fireEvent.change(color, { target: { value: '#336699' } });
    act(() => {
        down({ scenePoint: { x: 0, y: 0 } });
        canvas.handlers['mouse:move']({ scenePoint: { x: 30, y: 40 } });
        canvas.handlers['mouse:up']();
    });
    expect(canvas.objects[0]).toMatchObject({ width: 30, height: 40, fill: '#336699' });
    fireEvent.click(screen.getByTitle('선택'));
    fireEvent.change(color, { target: { value: '#112233' } });
    expect(canvas.objects[0].fill).toBe('#112233');
    await act(async () => fireEvent.click(screen.getByTitle('실행 취소 Ctrl+Z')));
    expect(state.canvas).toBe(canvas);
    expect(canvas.handlers['mouse:down']).toBe(down);
    expect(canvas.objects[0].fill).toBe('#336699');
});

test('records new edits after leaving a document while Fabric is still restoring it', async () => {
    let deliverDocument;
    getDesignDocument.mockReturnValueOnce(new Promise(resolve => { deliverDocument = resolve; }));
    openEditor('/custom/design?designId=slow');
    const canvas = state.canvas;
    const load = vi.spyOn(canvas, 'loadFromJSON').mockImplementationOnce((_json, _reviver, { signal }) =>
        new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })));
    await act(async () => deliverDocument({ data: { aiDesignId: 'slow', versions: [{
        versionNo: 1, designJson: JSON.stringify({ canvasJson: { objects: [] } }),
    }] } }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await act(async () => fireEvent.click(screen.getByRole('link', { name: '문서 닫기' })));
    expect(load.mock.calls[0][2].signal.aborted).toBe(true);
    act(() => {
        canvas.add(new Rect({ width: 10, height: 10 }));
        canvas.handlers['object:modified']();
    });
    const undo = screen.getByTitle('실행 취소 Ctrl+Z');
    expect(undo).toBeEnabled();
    await act(async () => fireEvent.click(undo));
    expect(canvas.objects).toHaveLength(0);
});
