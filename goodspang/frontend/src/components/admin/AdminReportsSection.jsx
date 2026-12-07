import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getReports, processReport } from '../../api/communityApi';
import SafetyDialog from '../common/SafetyDialog';
import { Link } from 'react-router-dom';

const states = { OPEN: '접수', REVIEWING: '검토 중', RESOLVED: '처리 완료', DISMISSED: '기각' };
const reasons = { SPAM: '스팸', COPYRIGHT: '저작권 침해', ABUSE: '욕설·괴롭힘', INAPPROPRIATE: '부적절한 콘텐츠', OTHER: '기타' };
const actions = { NONE: '계정 변경 없음', SUSPEND: '계정 정지', RESTORE: '정지 해제', DELETE: '계정 삭제 (강제 탈퇴)' };
const memberStates = { ACTIVE: '정상', INACTIVE: '정지', WITHDRAWN: '탈퇴', PENDING: '가입 대기' };
function ReportRow({ report, onSaved }) {
    const [status, setStatus] = useState(report.status);
    const [note, setNote] = useState(report.processingNote || '');
    const [action, setAction] = useState('NONE');
    const [confirm, setConfirm] = useState(false);
    const update = useMutation({ mutationFn: processReport, onSuccess: () => { setConfirm(false); onSaved(); } });
    const save = () => update.mutate({ id: report.id, status, note: note.trim(), version: report.version, action });
    return <article className="notification-item">
        <div><h3>#{report.id} · {report.targetType} {report.targetId}</h3>
            <p>신고자: {report.reporterNickname || '회원'} (#{report.reporterId}) · {report.createdAt?.replace('T', ' ')}</p>
            <p>사유: {reasons[report.reason] || report.reason}</p>
            <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{report.detail || '상세 내용 없음'}</p>
            <details>
                <summary>신고 당시 증거</summary>
                {report.evidenceSnapshot ? <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{report.evidenceSnapshot}</pre>
                    : <p>신고 당시 저장된 증거가 없습니다. 현재 콘텐츠는 신고 당시와 다를 수 있습니다.</p>}
            </details>
            <p>대상 계정: {report.ownerNickname || '확인 불가'} {report.ownerId ? `(#${report.ownerId})` : ''} · {memberStates[report.ownerStatus] || '-'}</p>
            {report.ownerId && <Link to={`/designers/${report.ownerId}`} target="_blank" rel="noreferrer">디자이너 스토어 확인</Link>}
            <label>처리 상태 <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>처리 메모 <textarea maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <label>계정 조치 <select value={action} disabled={update.isPending} onChange={(e) => { setAction(e.target.value); if (e.target.value !== 'NONE') setStatus('RESOLVED'); }}>
                <option value="NONE">{actions.NONE}</option>
                {report.canModerate && report.ownerStatus === 'ACTIVE' && <option value="SUSPEND">{actions.SUSPEND}</option>}
                {report.canModerate && report.ownerStatus === 'INACTIVE' && <option value="RESTORE">{actions.RESTORE}</option>}
                {report.canModerate && report.ownerStatus !== 'WITHDRAWN' && <option value="DELETE">{actions.DELETE}</option>}
            </select></label>
            <button type="button" disabled={update.isPending || !note.trim() || (action !== 'NONE' && status !== 'RESOLVED')}
                onClick={() => action === 'NONE' ? save() : setConfirm(true)}>상태 저장</button>
            {report.actions?.length > 0 && <ul className="moderation-history">{report.actions.map(entry => <li key={entry.id}>
                {actions[entry.action]} · 관리자 #{entry.adminId} · {entry.createdAt?.replace('T', ' ')}<p>{entry.note}</p>
            </li>)}</ul>}
            {confirm && <SafetyDialog title={actions[action]} busy={update.isPending} onClose={() => setConfirm(false)}>
                <p>{report.ownerNickname || '회원'} (#{report.ownerId}) 계정에 {actions[action]} 조치를 적용하시겠습니까?</p>
                <p className="moderation-warning">{action === 'DELETE' ? '강제 탈퇴 후 이 화면에서 복구할 수 없습니다. 주문·신고 기록은 보존하며 로그인과 계정 이용을 차단합니다.' : action === 'SUSPEND' ? '기존 로그인 상태에서도 계정 이용이 제한됩니다. 확인 후 정지 해제할 수 있습니다.' : '계정 로그인을 다시 허용합니다.'}</p>
                <button type="button" disabled={update.isPending} onClick={save}>조치 확정</button>
                {update.isError && <p role="alert">{update.error?.customMessage || '처리하지 못했습니다. 목록을 새로고침해 주세요.'}</p>}
            </SafetyDialog>}
            {!confirm && update.isError && <p role="alert">{update.error?.customMessage || '저장하지 못했습니다.'}</p>}
        </div>
    </article>;
}
export default function AdminReportsSection() {
    const [page, setPage] = useState(0);
    const [status, setStatus] = useState('');
    const client = useQueryClient();
    const query = useQuery({ queryKey: ['admin-reports', page, status], queryFn: () => getReports(page, status) });
    return <section><h2>신고 관리</h2>
        <label>상태 필터 <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
            <option value="">전체</option>{Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <p>사유와 대상 콘텐츠를 확인한 후 조치해 주세요. 계정 삭제는 기록을 보존하는 강제 탈퇴이며, 조치 이력은 남습니다.</p>
        {query.isLoading && <p>불러오는 중…</p>}{query.isError && <p role="alert">신고 목록을 불러오지 못했습니다.</p>}
        {query.data?.data?.content?.map((report) => <ReportRow key={`${report.id}-${report.version}`} report={report} onSaved={() => Promise.all(
            ['admin-reports', 'admin-members', 'designer', 'designers'].map(key => client.invalidateQueries({ queryKey: [key] })))} />)}
        {query.isSuccess && !query.data?.data?.content?.length && <p>접수된 신고가 없습니다.</p>}
        <button disabled={page === 0 || query.isFetching} onClick={() => setPage(page - 1)}>이전</button>
        <span> {page + 1} 페이지 </span>
        <button disabled={query.isFetching || !query.data?.data || query.data.data.last} onClick={() => setPage(page + 1)}>다음</button>
    </section>;
}
