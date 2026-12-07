import { afterEach, expect, it } from 'vitest';
import { queryClient } from '../lib/queryClient';
import { clearAuthSession, saveAuthSession } from './auth';

afterEach(clearAuthSession);

it.each([false,true])('preserves in-flight public reads when restoring the first session (member %s)', async (signedIn) => {
    let finish;
    const read=queryClient.fetchQuery({queryKey:['designers',0,''],queryFn:()=>new Promise(resolve=>{finish=resolve;})});
    if (signedIn) saveAuthSession({member:{memberId:2},restoring:true});
    else clearAuthSession({onlyIfSignedIn:true});
    finish(['작업실']);
    await expect(read).resolves.toEqual(['작업실']);
    expect(queryClient.getQueryData(['designers',0,''])).toEqual(['작업실']);
});

it('discards private data on logout and account changes, but keeps same-account updates', () => {
    saveAuthSession({ member: { memberId: 1 } });
    queryClient.setQueryData(['order', 1], { owner: 1 });
    saveAuthSession({ member: { memberId: 1, nickname: 'updated' } });
    expect(queryClient.getQueryData(['order', 1])).toEqual({ owner: 1 });
    saveAuthSession({ member: { memberId: 2 } });
    expect(queryClient.getQueryData(['order', 1])).toBeUndefined();
    queryClient.setQueryData(['my-info'], { memberId: 2 });
    clearAuthSession();
    expect(queryClient.getQueryData(['my-info'])).toBeUndefined();
});

it('does not restore an old account request that finishes after logout', async () => {
    saveAuthSession({ member: { memberId: 1 } });
    let finish;
    const request = queryClient.fetchQuery({
        queryKey: ['order', 1],
        queryFn: () => new Promise((resolve) => { finish = resolve; }),
    }).catch(() => undefined);
    clearAuthSession();
    finish({ owner: 1 });
    await request;
    expect(queryClient.getQueryData(['order', 1])).toBeUndefined();
});
