import { expect, it } from 'vitest';
import { queryClient, readRetryDelay } from './queryClient';

it('waits out the server read limit once without replaying checkout or other writes', () => {
    const err={response:{status:429,headers:{'retry-after':'17'}}};
    const policy=queryClient.getDefaultOptions();
    expect(policy.queries.retry(0,err)).toBe(true);
    expect(readRetryDelay(0,err)).toBeGreaterThanOrEqual(17000);
    expect(policy.queries.retry(1,err)).toBe(false);
    expect(policy.queries.retry(0,{response:{status:401}})).toBe(false);
    expect(policy.mutations.retry).toBe(0);
});
