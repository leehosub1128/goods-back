import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {ActionButton} from '../../components/PdfControls';
import type {AssistanceDraft, DraftResult} from '../../api/assistanceApi';
import {issueTypes} from './workspaceHelpers';
import {assistanceStyles as s} from './assistanceStyles';

export function DraftAssistant({content, suggest, onApply}: {
  readonly content: string;
  readonly suggest: (content: string) => Promise<DraftResult>;
  readonly onApply: (draft: AssistanceDraft) => void;
}) {
  const [result, setResult] = useState<DraftResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1; setResult(null); setBusy(false); setError(false);
    return () => { generation.current += 1; };
  }, [content, suggest]);
  const run = async () => {
    const current = ++generation.current;
    setBusy(true); setError(false); setResult(null);
    try { const next = await suggest(content); if (generation.current === current) setResult(next); }
    catch { if (generation.current === current) setError(true); }
    finally { if (generation.current === current) setBusy(false); }
  };
  return <View style={s.panel}>
    <Text style={s.heading}>한 줄 보고, AI가 정리해 드려요</Text>
    <Text style={s.meta}>버튼을 누르면 입력한 글을 외부 AI로 보내 유형·긴급도를 제안합니다. 개인정보는 제외해 주세요. 원문과 사진은 그대로 유지됩니다.</Text>
    <ActionButton label={busy ? '보고 정리 중…' : 'AI 보고 정리'} variant="outline" disabled={busy || !content.trim()} onPress={() => void run()} />
    {error ? <Text accessibilityRole="alert" style={s.error}>AI 연결에 실패했습니다. 다시 시도하거나 아래에서 직접 선택해 주세요.</Text> : null}
    {result ? <Text accessibilityLiveRegion="polite" style={s.meta}>{result.message}</Text> : null}
    {result?.mode === 'AI' && result.data ? <View style={s.intro}>
      <Text style={s.badge}>검토할 AI 초안</Text>
      <Text style={s.body}>{result.data.title}</Text>
      <Text style={s.body}>{issueTypes.find(t => t.key === result.data?.issueType)?.label ?? '기타'} · {result.data.priority === 'HIGH' ? '긴급' : '일반'}</Text>
      {result.data.questions.map(q => <Text key={q} style={s.body}>확인해 주세요: {q}</Text>)}
      <ActionButton label="확인한 유형·긴급도 적용" onPress={() => { if (result.data) onApply(result.data); }} />
    </View> : null}
  </View>;
}
