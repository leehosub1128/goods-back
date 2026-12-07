import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { createDesignDocument, deleteDesignDocument, saveDesignVersion, uploadDesignImage } from '../../api/designApi';
import { getMyInfo } from '../../api/memberApi';
import { getStoredUser, saveAuthSession } from '../../utils/auth';
import { sanitizeTextValue } from '../../utils/inputFilters';
import { VECTOR_EDITOR } from '../../utils/vectorDesign';
import SaveNameDialog from '../design-custom/SaveNameDialog';
import '../../pages/DesignCustomPage.css';

export default function VectorSavePanel({engine, doc, version, ready, onDialog}) {
    const client=useQueryClient(), navigate=useNavigate();
    const [open,setOpen]=useState(false), [name,setName]=useState(''), [error,setError]=useState('');
    const [busy,setBusy]=useState(false), [needsLogin,setNeedsLogin]=useState(false);
    const [mode,setMode]=useState('save'), [deleteError,setDeleteError]=useState('');
    const lock=useRef(false), newId=useRef('');
    const dialog=show=>{setOpen(show);onDialog(show);};
    function begin(nextMode='save') {
        if(lock.current || !ready) return;
        setMode(nextMode); setName(nextMode==='saveAs' ? (version.designName || '일러스트')+' 복사본' : nextMode==='variant' ? '' : version?.designName || '나의 일러스트');
        setError(''); setNeedsLogin(false); dialog(true);
    }
    async function remove() {
        if(!doc || lock.current || !window.confirm(`‘${version.designName}’ 디자인의 모든 버전을 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return;
        lock.current=true; setBusy(true); setDeleteError('');
        try {
            await deleteDesignDocument(doc.aiDesignId);
            void client.invalidateQueries({queryKey:['design-documents']});
            void client.invalidateQueries({queryKey:['my-info']});
            navigate('/custom/design',{replace:true});
            client.removeQueries({queryKey:['design-document',doc.aiDesignId],exact:true});
        } catch(err) {setDeleteError(err.customMessage || '디자인을 삭제하지 못했습니다. 다시 시도해 주세요.');}
        finally {lock.current=false; setBusy(false);}
    }
    async function submit() {
        if(lock.current) return;
        const designName=sanitizeTextValue(name).trim();
        if(!designName || designName.length>100){setError('디자인 이름을 1~100자로 입력해 주세요.');return;}
        lock.current=true; setBusy(true); setError('');
        try {
            let member=getStoredUser();
            if(!member.memberId) {member=(await getMyInfo())?.data; if(member?.memberId) saveAuthSession({member});}
            if(!member?.memberId){setNeedsLogin(true);throw new Error('로그인한 뒤 다시 저장해 주세요.');}
            setNeedsLogin(false);
            const snapshot=engine.current.snapshot();
            const preview=await snapshot.preview;
            const designJson=JSON.stringify({mode:'design',editor:VECTOR_EDITOR,schemaVersion:1,designName,
                designType:'일러스트',scene:snapshot.scene,savedAt:new Date().toISOString()});
            if(designJson.length>2000000) throw new Error('디자인 용량이 너무 큽니다. 패스를 줄인 후 다시 시도해 주세요.');
            const append=doc && mode!=='saveAs';
            const id=append ? doc.aiDesignId : (newId.current ||= crypto.randomUUID());
            const upload=await uploadDesignImage(new File([preview],id+'-preview.png',{type:'image/png'}));
            const url=upload?.data?.imageUrl;
            if(!url) throw new Error('미리보기 업로드를 확인하지 못했습니다. 다시 시도해 주세요.');
            const payload={designName,designJson,previewImageUrl:url,thumbnailUrl:url,saveType:'MANUAL'};
            let updated, number;
            if(append){
                const saved=(await saveDesignVersion(id,{...payload,parentVersionId:version.aiDesignVersionId,variantName:mode==='variant'?designName:version.variantName})).data;
                number=saved.versionNo; updated={...doc,latestVersionNo:number,versions:[...doc.versions,saved]};
            } else {
                // Standalone design documents use the same default product reference as the original editor.
                updated=(await createDesignDocument({...payload,aiDesignId:id,productId:doc?.productId || 1})).data;
                number=updated.latestVersionNo;
            }
            client.setQueryData(['design-document',id],{data:updated});
            void client.invalidateQueries({queryKey:['design-documents']});
            void client.invalidateQueries({queryKey:['my-info']});
            dialog(false);
            navigate('/custom/design?designId='+encodeURIComponent(id)+'&version='+number,{replace:true});
        } catch(err){
            if(err.response?.status===401) setNeedsLogin(true);
            setError(err.customMessage || err.message || '저장에 실패했습니다. 그림은 그대로 남아 있습니다.');
        } finally {lock.current=false; setBusy(false);}
    }
    return <div className="vlab-export">
        {version && <span role="status">{version.designName} · 저장된 버전 v{version.versionNo}</span>}
        <button type="button" onClick={()=>begin()} disabled={!ready || busy}>{doc?'새 버전 저장':'내 디자인에 저장'}</button>
        <Link to="/mypage?history=design#saved-designs" target="_blank" rel="noopener noreferrer">내 디자인 불러오기</Link>
        {doc && <>
            <Link to={'/product-registration/request?tab=design&designId='+encodeURIComponent(doc.aiDesignId)+'&version='+version.versionNo}
                target="_blank" rel="noopener noreferrer">저장한 버전 등록 신청</Link>
            <details className="vlab-manage"><summary>디자인 관리</summary><div>
                <button type="button" disabled={!ready || busy} onClick={()=>begin('saveAs')}>다른 이름으로 저장</button>
                <button type="button" disabled={!ready || busy} onClick={()=>begin('variant')}>새 변형으로 저장</button>
                <Link to={'/mypage/designs/'+encodeURIComponent(doc.aiDesignId)+'?version='+version.versionNo} target="_blank" rel="noopener noreferrer">버전 이력 보기</Link>
                <button type="button" disabled={busy} onClick={remove}>저장된 디자인 삭제</button>
            </div></details>
            {deleteError && <span role="alert">{deleteError}</span>}
        </>}
        <SaveNameDialog isOpen={open} saveDialogMode={mode} designIdFromQuery={doc?.aiDesignId} saveNameInput={name} isSaving={busy}
            feedback={error && <span role="alert">{error} {needsLogin && <Link to="/login" target="_blank" rel="noopener noreferrer">새 창에서 로그인</Link>}</span>}
            onChangeName={e=>setName(e.target.value)} onConfirm={submit} onCancel={()=>dialog(false)}
            onKeyDown={e=>{if(e.nativeEvent.isComposing)return;if(e.key==='Enter')void submit();if(e.key==='Escape'&&!busy)dialog(false);}} />
    </div>;
}
