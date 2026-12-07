import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { answerAdminQna, getAdminQnas } from '../../api/adminApi';

export default function AdminQnaSection() {
    const queryClient = useQueryClient();
    const [drafts, setDrafts] = useState({});
    const qnasQuery = useQuery({ queryKey: ['admin-qnas'], queryFn: getAdminQnas });
    const answerMutation = useMutation({
        mutationFn: ({ qnaId, answer }) => answerAdminQna(qnaId, answer),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-qnas'] }),
    });
    const qnas = qnasQuery.data?.data || [];

    return (
        <section className="admin-panel">
            <div className="admin-panel-head">
                <h1>상품 문의</h1>
                <button type="button" onClick={() => qnasQuery.refetch()} disabled={qnasQuery.isFetching}>새로고침</button>
            </div>
            {qnasQuery.isError ? (
                <div role="alert" className="admin-empty-state">
                    {qnasQuery.error?.customMessage || '문의를 불러오지 못했습니다.'}
                    <button type="button" onClick={() => qnasQuery.refetch()}>다시 시도</button>
                </div>
            ) : qnas.length === 0 && !qnasQuery.isLoading ? (
                <div className="admin-empty-state">등록된 문의가 없습니다.</div>
            ) : (
                <div className="admin-table-wrap">
                    <table className="admin-table">
                        <thead><tr><th>상품</th><th>작성자</th><th>문의</th><th>등록일</th><th>답변</th></tr></thead>
                        <tbody>
                            {qnas.map((qna) => (
                                <tr key={qna.qnaId}>
                                    <td>{qna.productName || `상품 #${qna.productId}`}</td>
                                    <td>{qna.memberNickname || '회원'}</td>
                                    <td>{qna.question}</td>
                                    <td>{qna.createdAt ? new Date(qna.createdAt).toLocaleDateString('ko-KR') : '-'}</td>
                                    <td>
                                        {qna.answer ? qna.answer : (
                                            <div className="admin-qna-answer-form">
                                                <textarea
                                                    aria-label={`${qna.productName || '상품'} 문의 답변`}
                                                    maxLength={2000}
                                                    value={drafts[qna.qnaId] || ''}
                                                    onChange={(event) => setDrafts((current) => ({ ...current, [qna.qnaId]: event.target.value }))}
                                                />
                                                <button
                                                    type="button"
                                                    disabled={!drafts[qna.qnaId]?.trim() || answerMutation.isPending}
                                                    onClick={() => answerMutation.mutate({ qnaId: qna.qnaId, answer: drafts[qna.qnaId].trim() })}
                                                >답변 등록</button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {qnasQuery.isLoading && <tr><td colSpan={5} className="admin-empty-state">문의를 불러오는 중입니다.</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
            {answerMutation.isError && <p role="alert">{answerMutation.error?.customMessage || '답변 등록에 실패했습니다.'}</p>}
        </section>
    );
}
