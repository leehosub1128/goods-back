import type {Notification} from './features/notifications/model';
import type {MemberRole} from './types/models';

export const primaryRoutes = ['home', 'issues', 'notices', 'more'] as const;
export const memberRoutes = ['calendar', 'checklists', 'attendance', 'inventory', 'analytics', 'improvement', 'stores', 'profile', 'notifications', 'notificationSettings'] as const;
export const ownerRoutes = ['payroll', 'dashboard', 'staffDirectory'] as const;

export type AppRoute = typeof primaryRoutes[number] | typeof memberRoutes[number] | typeof ownerRoutes[number];
export type StoreRequestScope = {
  readonly storeId: number | null;
  readonly generation: number;
  readonly token: string;
};

export type FeatureReloadTarget = 'issues' | 'inventory' | 'workforce' | 'insights';

export function routesFor(role: MemberRole): readonly AppRoute[] {
  return role === 'OWNER' ? [...primaryRoutes, ...memberRoutes, ...ownerRoutes] : [...primaryRoutes, ...memberRoutes];
}

export function routeFor(role: MemberRole, route: AppRoute): AppRoute {
  return routesFor(role).includes(route) ? route : 'more';
}

export function isStoreResponseCurrent(request: StoreRequestScope, current: StoreRequestScope): boolean {
  return request.storeId === current.storeId
    && request.generation === current.generation
    && request.token === current.token;
}

export function notificationRoute(type: Notification['type']): AppRoute {
  switch (type) {
    case 'ISSUE_CREATED':
    case 'ISSUE_ASSIGNED':
    case 'ISSUE_COMMENTED':
    case 'ISSUE_STATUS_CHANGED':
    case 'ISSUE_URGENT_SET':
      return 'issues';
    case 'NOTICE_CREATED':
      return 'notices';
    case 'WORKFORCE_REQUESTED':
    case 'WORKFORCE_DECIDED':
    case 'SUBSTITUTE_REQUESTED':
    case 'SUBSTITUTE_ASSIGNED':
      return 'attendance';
    case 'CHECKLIST_ASSIGNED':
      return 'checklists';
    case 'INVENTORY_UPDATED':
    case 'INVENTORY_LOW_STOCK':
      return 'inventory';
    case 'ANALYTICS_UPDATED':
      return 'analytics';
    case 'STORE_JOIN_REQUESTED':
      return 'staffDirectory';
    case 'STORE_JOIN_APPROVED':
    case 'STORE_JOIN_REJECTED':
    case 'STORE_ACCESS_REVOKED':
    case 'STORE_MEMBER_LEFT':
      return 'stores';
    default:
      return 'notifications';
  }
}

export function notificationRefreshTarget(type: Notification['type']): FeatureReloadTarget | null {
  switch (type) {
    case 'ISSUE_CREATED':
    case 'ISSUE_ASSIGNED':
    case 'ISSUE_COMMENTED':
    case 'ISSUE_STATUS_CHANGED':
    case 'ISSUE_URGENT_SET':
      return 'issues';
    case 'WORKFORCE_REQUESTED':
    case 'WORKFORCE_DECIDED':
    case 'SUBSTITUTE_REQUESTED':
    case 'SUBSTITUTE_ASSIGNED':
      return 'workforce';
    case 'CHECKLIST_ASSIGNED':
    case 'ANALYTICS_UPDATED':
      return 'insights';
    case 'INVENTORY_UPDATED':
    case 'INVENTORY_LOW_STOCK':
      return 'inventory';
    case 'NOTICE_CREATED':
      return null;
    case 'STORE_JOIN_REQUESTED':
    case 'STORE_JOIN_APPROVED':
    case 'STORE_JOIN_REJECTED':
    case 'STORE_ACCESS_REVOKED':
    case 'STORE_MEMBER_LEFT':
      return null;
    default:
      return type;
  }
}
