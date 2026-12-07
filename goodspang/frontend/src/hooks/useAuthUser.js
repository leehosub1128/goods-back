import { useSyncExternalStore } from 'react';
import { getStoredUser, subscribeAuth } from '../utils/auth';

export const useAuthUser = () => useSyncExternalStore(subscribeAuth, getStoredUser, getStoredUser);
