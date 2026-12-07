import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { createReport } from '../../api/communityApi';
import { useAuthUser } from '../../hooks/useAuthUser';
import SafetyDialog from './SafetyDialog';

export default function ReportButton({ targetType, targetId, ownerId }) {
    const user = useAuthUser();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('SPAM');
    const [detail, setDetail] = useState('');
    const submit = useMutation({ mutationFn: createReport });
    if (ownerId && String(user.memberId) === String(ownerId)) return null;
    return <div>
        <button type="button" onClick={() => { submit.reset(); setReason('SPAM'); setDetail(''); setOpen(true); }}>{targetType === 'DESIGNER' ? '디자이너 신고' : '콘텐츠 신고'}</button>
        {open && <SafetyDialog title={targetType === 'DESIGNER' ? '디자이너 신고' : '콘텐츠 신고'} busy={submit.isPending} onClose={() => setOpen(false)}><form onSubmit={(event) => {
            event.preventDefault();
            if (submit.isPending || submit.isSuccess) return;
            submit.mutate({ targetType, targetId: String(targetId), reason, detail });
        }}>
            {!user.memberId ? <p>로그인 후 신고할 수 있습니다.</p> : <>
                <label>신고 사유 <select value={reason} onChange={(e) => setReason(e.target.value)}>
                    {Object.entries({ SPAM: '스팸', COPYRIGHT: '저작권 침해', ABUSE: '욕설·괴롭힘', INAPPROPRIATE: '부적절한 콘텐츠', OTHER: '기타' }).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select></label>
                <label>상세 내용 <textarea maxLength={2000} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
                <button disabled={submit.isPending || submit.isSuccess}>신고 접수</button>
                {submit.isSuccess && <p role="status">신고가 접수되었습니다. 관리자가 검토합니다.</p>}
                {submit.isError && <p role="alert">{submit.error?.customMessage || '신고하지 못했습니다.'}</p>}
            </>}
        </form></SafetyDialog>}
    </div>;
}
