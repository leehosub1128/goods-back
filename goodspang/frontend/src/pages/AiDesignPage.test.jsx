import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, test, vi } from 'vitest';
import AiDesignPage from './AiDesignPage';
import { generateAiDesignImage } from '../api/aiDesignApi';
import { createDesignDocument, getDesignDocument, saveDesignVersion } from '../api/designApi';

vi.mock('../api/aiDesignApi', () => ({ generateAiDesignImage: vi.fn() }));
vi.mock('../api/designApi', () => ({ createDesignDocument: vi.fn(), getDesignDocument: vi.fn(), saveDesignVersion: vi.fn(), resolveImageUrl: url => url }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({ memberId: 7 }) }));

const open = (url='/custom/ai-design') => render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}>
    <MemoryRouter initialEntries={[url]}><AiDesignPage /></MemoryRouter></QueryClientProvider>);
const version = (n, prompt = '저장한 고양이') => ({ aiDesignVersionId: 40+n, versionNo:n, designName:'고양이 키링',
    designJson: JSON.stringify({mode:'ai-design', requestMessage:prompt, previewImageUrl:'/cat.png', canvasWidth:1024, canvasHeight:1024}) });

test('generates from the settings and saves the preview under the chosen name', async () => {
    generateAiDesignImage.mockResolvedValue({ data: { imageUrl: '/cat.png', width: 1024, height: 1024 } });
    createDesignDocument.mockResolvedValue({data:{aiDesignId:'cat',latestVersionNo:1,versions:[version(1,'고양이')]}});
    open();
    const save = screen.getByRole('button', { name: '저장', exact: true });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: '디자인 설명' }), { target: { value: '고양이' } });
    fireEvent.click(screen.getByRole('button', { name: 'AI 이미지 생성' }));
    expect(await screen.findByRole('img', { name: '고양이' })).toHaveAttribute('src', '/cat.png');
    fireEvent.click(save);
    const name = screen.getByRole('textbox', { name: '저장 이름' });
    fireEvent.change(name, { target: { value: '고양이 키링' } });
    fireEvent.click(name.closest('.ai-save-modal').querySelector('.ai-save-confirm-button'));
    await waitFor(() => expect(createDesignDocument).toHaveBeenCalledWith(expect.objectContaining({
        memberId: 7, designName: '고양이 키링', previewImageUrl: '/cat.png',
    })));
    expect(screen.queryByRole('textbox', { name: '저장 이름' })).not.toBeInTheDocument();
});

test('opens an existing AI design and saves edits as a new version of the same document', async () => {
    getDesignDocument.mockResolvedValue({data:{aiDesignId:'cat',latestVersionNo:2,versions:[version(1,'이전'),version(2)]}});
    saveDesignVersion.mockResolvedValue({data:version(3,'수정한 설명')});
    open('/custom/ai-design?designId=cat');
    expect(await screen.findByRole('img',{name:'저장한 고양이'})).toHaveAttribute('src','/cat.png');
    const prompt=screen.getByRole('textbox',{name:'디자인 설명'});
    expect(prompt).toHaveValue('저장한 고양이');
    fireEvent.change(prompt,{target:{value:'수정한 설명'}});
    fireEvent.click(screen.getByRole('button',{name:'저장',exact:true}));
    expect(screen.getByRole('textbox',{name:'저장 이름'})).toHaveValue('고양이 키링');
    fireEvent.click(screen.getByRole('button',{name:'저장하기'}));
    await waitFor(()=>expect(saveDesignVersion).toHaveBeenCalledWith('cat',expect.objectContaining({
        parentVersionId:42, designDescription:'수정한 설명', previewImageUrl:'/cat.png',
    })));
});

test('never substitutes a different version or a blank editor for a missing version', async () => {
    getDesignDocument.mockResolvedValue({data:{aiDesignId:'cat',versions:[version(1)]}});
    open('/custom/ai-design?designId=cat&version=9');
    expect(await screen.findByRole('alert')).toHaveTextContent('원본은 변경되지 않았습니다');
    expect(screen.queryByRole('button',{name:'저장',exact:true})).not.toBeInTheDocument();
});
