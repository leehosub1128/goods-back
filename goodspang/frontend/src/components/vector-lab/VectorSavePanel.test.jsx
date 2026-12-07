import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { createDesignDocument, deleteDesignDocument, saveDesignVersion, uploadDesignImage } from '../../api/designApi';
import { getStoredUser } from '../../utils/auth';
import { getMyInfo } from '../../api/memberApi';
import VectorSavePanel from './VectorSavePanel';

vi.mock('../../api/designApi',()=>({createDesignDocument:vi.fn(),deleteDesignDocument:vi.fn(),saveDesignVersion:vi.fn(),uploadDesignImage:vi.fn()}));
vi.mock('../../api/memberApi',()=>({getMyInfo:vi.fn()}));
vi.mock('../../utils/auth',()=>({getStoredUser:vi.fn(),saveAuthSession:vi.fn()}));

const source=[['Layer',{children:[['Path',{closed:true,data:{polygonSides:9,label:'9각형'},segments:[[0,0],[20,30],[0,30]]}]]}]];
function Location(){return <output>{useLocation().search}</output>;}
function mount(props={}) {
    const engine={current:{snapshot:()=>({scene:source,preview:Promise.resolve(new Blob(['preview'],{type:'image/png'}))})}};
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>
        <VectorSavePanel engine={engine} ready onDialog={()=>{}} {...props}/><Location/>
    </MemoryRouter></QueryClientProvider>);
}
function open(props={}) {
    mount(props);
    fireEvent.click(screen.getByRole('button',{name:props.doc?'새 버전 저장':'내 디자인에 저장'}));
    const dialog=within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('디자인 이름'),{target:{value:'나의 도안'}});
    return dialog.getByRole('button',{name:props.doc?'수정':'저장'});
}
beforeEach(()=>{
    vi.resetAllMocks();getStoredUser.mockReturnValue({memberId:7});
    uploadDesignImage.mockResolvedValue({data:{imageUrl:'/preview.png'}});
});
it('keeps the name dialog on upload failure, then creates one editable design with its preview',async()=>{
    uploadDesignImage.mockRejectedValueOnce(Error('업로드 실패'));
    createDesignDocument.mockImplementation(async data=>({data:{...data,latestVersionNo:1,versions:[]}}));
    const submit=open();fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('업로드 실패');
    expect(createDesignDocument).not.toHaveBeenCalled();
    fireEvent.click(submit);fireEvent.click(submit);
    await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(createDesignDocument).toHaveBeenCalledTimes(1);
    const request=createDesignDocument.mock.calls[0][0];
    expect(request).toMatchObject({designName:'나의 도안',previewImageUrl:'/preview.png',saveType:'MANUAL'});
    expect(JSON.parse(request.designJson)).toMatchObject({mode:'design',editor:'vector-lab',scene:source});
    await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('version=1'));
});
it('appends a version to the same document with the edited version as parent',async()=>{
    const version={versionNo:1,aiDesignVersionId:12,variantName:'기본 변형',designName:'처음'};
    saveDesignVersion.mockResolvedValue({data:{versionNo:3}});
    fireEvent.click(open({doc:{aiDesignId:'original',versions:[version]},version}));
    await waitFor(()=>expect(saveDesignVersion).toHaveBeenCalledWith('original',expect.objectContaining({parentVersionId:12})));
    expect(createDesignDocument).not.toHaveBeenCalled();
    expect(await screen.findByText('?designId=original&version=3')).toBeInTheDocument();
});
it('keeps anonymous artwork in the current tab rather than uploading it or redirecting away',async()=>{
    getStoredUser.mockReturnValue({});getMyInfo.mockRejectedValue({response:{status:401}});
    fireEvent.click(open());
    expect(await screen.findByRole('link',{name:'새 창에서 로그인'})).toHaveAttribute('target','_blank');
    expect(uploadDesignImage).not.toHaveBeenCalled();
});
const version={versionNo:2,aiDesignVersionId:14,variantName:'기본 변형',designName:'원본'};
const doc={aiDesignId:'original',productId:7,versions:[version]};
it('creates an independent copy without overwriting the original',async()=>{
    createDesignDocument.mockImplementation(async data=>({data:{...data,latestVersionNo:1,versions:[]}}));
    mount({doc,version});
    fireEvent.click(screen.getByRole('button',{name:'다른 이름으로 저장'}));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'다른 이름으로 저장'}));
    await waitFor(()=>expect(createDesignDocument).toHaveBeenCalledTimes(1));
    expect(createDesignDocument.mock.calls[0][0].aiDesignId).not.toBe(doc.aiDesignId);
    expect(saveDesignVersion).not.toHaveBeenCalled();
});
it('keeps a named variant under its source document and parent version',async()=>{
    saveDesignVersion.mockResolvedValue({data:{versionNo:3}});
    mount({doc,version});
    fireEvent.click(screen.getByRole('button',{name:'새 변형으로 저장'}));
    fireEvent.change(screen.getByLabelText('디자인 이름'),{target:{value:'초록'}});
    fireEvent.click(screen.getByRole('button',{name:'변형 저장'}));
    await waitFor(()=>expect(saveDesignVersion).toHaveBeenCalledWith('original',expect.objectContaining({parentVersionId:14,variantName:'초록'})));
});
it('opens the saved version for review and deletes only the chosen document after confirmation',async()=>{
    const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    try {
        mount({doc,version});
        expect(screen.getByRole('link',{name:'저장한 버전 등록 신청'})).toHaveAttribute('href','/product-registration/request?tab=design&designId=original&version=2');
        const remove=screen.getByRole('button',{name:'저장된 디자인 삭제'});
        fireEvent.click(remove);expect(deleteDesignDocument).not.toHaveBeenCalled();
        deleteDesignDocument.mockRejectedValueOnce(Error('offline'));fireEvent.click(remove);
        expect(await screen.findByRole('alert')).toHaveTextContent('삭제하지 못했습니다');
        expect(deleteDesignDocument).toHaveBeenCalledWith('original');
    } finally {confirm.mockRestore();}
});
