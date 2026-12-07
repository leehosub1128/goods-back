import { getMyInfo } from './memberApi';
import { getStoredUser } from '../utils/auth';

let pending;

// The shell, login page and route guard can all mount in the same navigation.
export function checkSession() {
    const user = getStoredUser();
    if (pending?.user === user) return pending.request;
    const request = getMyInfo().finally(() => {
        if (pending?.request === request) pending = undefined;
    });
    pending = { user, request };
    return request;
}
