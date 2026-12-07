import React, {useEffect, useRef, useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {assistanceApi, type HandoverResult, type InspectionProposal, type ReviewResult} from '../../api/assistanceApi';
import {AppIcon} from '../../components/AppIcon';
import {TypingText} from '../../components/motion';
import {ActionButton} from '../../components/PdfControls';
import {palette} from '../../theme/palette';
import {assistanceStyles as s} from './assistanceStyles';

type Props = {
  readonly token: string; readonly storeId: number; readonly role: 'OWNER' | 'STAFF';
  readonly onOpen: (id: number) => void;
  readonly onRecordResult?: (content: string) => void;
  readonly api?: typeof assistanceApi;
};
export function AssistancePanel({token, storeId, role, onOpen, onRecordResult, api = assistanceApi}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handover, setHandover] = useState<HandoverResult | null>(null);
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [saved, setSaved] = useState<InspectionProposal[]>([]);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    generation.current++; setHandover(null); setReview(null); setSaved([]); setSavedLoaded(false); setError(null); setBusy(false);
    return () => { generation.current++; };
  }, [token, storeId, role]);
  const run = async (action: 'handover' | 'review' | 'saved') => {
    const current = ++generation.current;
    setBusy(true); setError(null);
    try {
      if (action === 'handover') { const next = await api.handover(token, storeId); if (current === generation.current) {setHandover(next); setReview(null);} }
      if (action === 'review') { const next = await api.review(token, storeId); if (current === generation.current) {setReview(next); setHandover(null); setSaved(next.data.proposals);} }
      if (action === 'saved') { const next = await api.saved(token, storeId); if (current === generation.current) {setSaved(next); setSavedLoaded(true); setHandover(null); setReview(null);} }
    } catch { if (current === generation.current) setError('불러오지 못했습니다. 다시 시도해 주세요. 기존 이슈는 아래 목록에서 확인할 수 있습니다.'); }
    finally { if (current === generation.current) setBusy(false); }
  };
  const approve = async (proposal: InspectionProposal) => {
    const current = ++generation.current;
    setBusy(true); setError(null);
    try {
      const next = await api.approve(token, storeId, proposal.proposalId);
      if (current === generation.current) setSaved(items => items.map(p => p.proposalId === next.proposalId ? next : p));
    } catch { if (current === generation.current) setError('승인 결과를 확인하지 못했습니다. 저장된 제안을 다시 불러오거나 재시도해 주세요. 같은 제안은 중복 생성되지 않습니다.'); }
    finally { if (current === generation.current) setBusy(false); }
  };
  const link = (id: number, title?: string) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={`근거 이슈 ${id} 보기`}
    style={s.link} onPress={() => onOpen(id)}><Text style={s.linkText}>#{id} {title ?? '원본 이슈 보기'} →</Text></Pressable>;
  const assigned = handover?.data.sources.reduce<Record<string, typeof handover.data.sources>>((groups, source) => {
    const name = source.assigneeId === null ? '담당자 미지정' : `${source.assigneeName ?? '담당자'} · #${source.assigneeId}`;
    (groups[name] ??= []).push(source); return groups;
  }, {});
  return <View style={s.panel}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} style={s.toggle} onPress={() => setExpanded(!expanded)}>
      <View style={s.panelHead}>
        <AppIcon color={palette.primary} name="sparkles" size={16} />
        <View style={s.panelHeadCopy}>
          <Text style={s.panelTitle}>AI 브리핑 · 운영 도우미</Text>
          {expanded ? <Text style={s.meta}>남은 일과 반복 문제를 근거와 함께 확인하세요.</Text> : null}
        </View>
        <AppIcon color={palette.muted} name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={15} />
      </View>
    </Pressable>
    {expanded ? <>
      <Text style={s.meta}>AI 요청 시 이슈의 제목·본문·처리 결과가 외부 AI에 전달됩니다. 숫자·담당은 서버 기록, 요약·묶음은 검토할 AI 초안입니다.</Text>
      <ActionButton label={busy ? '처리 중…' : '교대 브리핑 만들기'} variant="outline" disabled={busy} onPress={() => void run('handover')} />
      {role === 'OWNER' ? <>
        <ActionButton label="최근 30일 반복 문제 찾기" variant="outline" disabled={busy} onPress={() => void run('review')} />
        <ActionButton label="저장된 점검 제안 보기" variant="outline" disabled={busy} onPress={() => void run('saved')} />
      </> : null}
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {savedLoaded && !review && !handover && saved.length === 0 ? <Text style={s.meta}>저장된 점검 제안이 없습니다. 최근 30일 반복 문제 찾기로 시작하세요.</Text> : null}
      {handover ? <>
        <Text style={s.badge}>{handover.mode === 'AI' ? 'AI 초안 + 원본 기록' : '원본 기록'}</Text>
        <Text style={s.meta}>{handover.message}</Text>
        <Text style={s.body}>미완료 {handover.data.totalOpen}건 · 긴급 {handover.data.urgent}건 · 미배정 {handover.data.unassigned}건</Text>
        {handover.data.truncated ? <Text style={s.meta}>오래된 미완료 이슈 100건을 표시합니다. 전체는 이슈 목록에서 확인하세요.</Text> : null}
        {Object.entries(assigned ?? {}).map(([name, sources]) => <View key={name} style={s.row}>
          <Text style={s.heading}>{name}</Text>
          {sources.map(source => <View key={source.issueId}>
            {link(source.issueId, source.title)}
            {handover.data.notes.some(n => n.issueId === source.issueId)
              ? <TypingText style={s.body} text={handover.data.notes.find(n => n.issueId === source.issueId)?.note ?? ''} />
              : <Text style={s.body}>{source.content}</Text>}
          </View>)}
        </View>)}
      </> : null}
      {review ? <>
        <Text style={s.badge}>{review.mode === 'AI' ? 'AI 반복 후보' : '분석 안내'}</Text>
        <Text style={s.meta}>{review.message}</Text>
        <Text style={s.meta}>{review.data.from.slice(0, 10)} ~ {review.data.to.slice(0, 10)} · {review.data.sources.length}건 분석 대상{review.data.truncated ? ' (최근 100건에 한정)' : ''}</Text>
      </> : null}
      {role === 'OWNER' ? saved.map(proposal => <View key={proposal.proposalId} style={s.row}>
        <Text style={s.heading}>{proposal.title}</Text>
        <Text style={s.badge}>서로 다른 근거 {proposal.count}건 · 확인이 필요한 반복 후보</Text>
        {!proposal.templateId ? <Text style={s.meta}>생성 후 24시간 안에 승인할 수 있습니다. 만료되면 다시 분석해 주세요.</Text> : null}
        <Text style={s.body}>{proposal.task}</Text>
        {proposal.issueIds.map(id => link(id, review?.data.sources.find(source => source.issueId === id)?.title))}
        {proposal.templateId ? <>
          <Text accessibilityLiveRegion="polite" style={s.body}>점검표 #{proposal.templateId}에 반영했습니다. 점검한 결과를 새 이슈로 남겨 다음 교대에 공유하세요.</Text>
          {onRecordResult ? <ActionButton label="점검 결과 이슈로 남기기" variant="outline" onPress={() => onRecordResult(
            `점검: ${proposal.task}\n근거 이슈: ${proposal.issueIds.map(id => `#${id}`).join(', ')}\n점검 결과: `.slice(0, 300))} /> : null}
        </>
          : <ActionButton label="근거 확인 완료 · 점검표에 반영" disabled={busy} onPress={() => void approve(proposal)} />}
      </View>) : null}
    </> : null}
  </View>;
}
