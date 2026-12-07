import {dashboardSchema} from '../features/dashboard/model';
import {authenticatedRequest} from './core';

export const dashboardApi = {
  getDashboard(token: string, month: string) {
    return authenticatedRequest('dashboard', dashboardSchema, {
      token, options: {searchParams: {month}},
    });
  },
} as const;
