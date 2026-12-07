import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { blockMember, unblockMember } from '../../api/interactionApi';
import SafetyDialog from './SafetyDialog';

export default function BlockButton({ memberId, nickname, blocked = false }) {
    const [open, setOpen] = useState(false);
    const client = useQueryClient();
    const mutation = useMutation({ mutationFn: () => blocked ? unblockMember(memberId) : blockMember(memberId),
        onSuccess: async () => {
            setOpen(false);
            await Promise.all(['member-blocks', 'follow-connections', 'follows', 'designer', 'designers', 'follow-feed'].map(
                key => client.invalidateQueries({ queryKey: [key] })));
        } });
    return <><button type="button" onClick={() => { mutation.reset(); setOpen(true); }}>{blocked ? '차단 해제' : '팔로워 차단'}</button>
        {open && <SafetyDialog title={blocked ? '차단 해제' : '팔로워 차단'} onClose={() => setOpen(false)} busy={mutation.isPending}>
            <p>{nickname || '회원'} 님을 {blocked ? '차단 해제' : '차단'}하시겠습니까?</p>
            <p>{blocked ? '팔로우 관계는 자동으로 복구되지 않습니다.' : '양쪽 팔로우가 해제되고 다시 팔로우할 수 없습니다. 공개 화면 열람까지 차단하는 기능은 아닙니다.'}</p>
            <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? '처리 중…' : '확인'}</button>
            {mutation.isError && <p role="alert">{mutation.error?.customMessage || '차단 설정을 변경하지 못했습니다.'}</p>}
        </SafetyDialog>}
    </>;
}
