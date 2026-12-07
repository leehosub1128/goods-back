import React, {useEffect} from 'react';
import {Platform, Pressable, Text, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {AppContent} from '../App';
import type {Dashboard} from './features/dashboard/model';
import type {Notification, StoreRealtimeUpdate} from './features/notifications/model';
import type {AppRoute} from './appNavigation';
import type {Member, Store} from './types/models';
import type {NoticeResponse} from './features/notices/types';

type LiveClientCallbacks = {
  readonly onResync: (notifications: readonly Notification[]) => void;
  readonly onNotification: (notification: Notification) => void;
  readonly onStoreUpdate: (update: StoreRealtimeUpdate) => void;
  readonly onReconnect: () => void;
  readonly onError: (error: Error) => void;
};

type Harness = {
  clients: LiveClientCallbacks[];
  featureReloads: string[];
  toastNotifications: number[];
  member: Member;
  stores: Store[];
  login: ReturnType<typeof vi.fn>;
  getMe: ReturnType<typeof vi.fn>;
  getStores: ReturnType<typeof vi.fn>;
  getMyJoinRequests: ReturnType<typeof vi.fn>;
  getStaff: ReturnType<typeof vi.fn>;
  signup: ReturnType<typeof vi.fn>;
  saveStore: ReturnType<typeof vi.fn>;
  deleteStore: ReturnType<typeof vi.fn>;
  joinStore: ReturnType<typeof vi.fn>;
  updateMe: ReturnType<typeof vi.fn>;
  selectInitialRole: ReturnType<typeof vi.fn>;
  deleteMe: ReturnType<typeof vi.fn>;
  getDashboard: ReturnType<typeof vi.fn>;
  getNoticeRecords: ReturnType<typeof vi.fn>;
  getNotifications: ReturnType<typeof vi.fn>;
  markNoticeRead: ReturnType<typeof vi.fn>;
  getNoticeReceipts: ReturnType<typeof vi.fn>;
  markNotificationRead: ReturnType<typeof vi.fn>;
  activate: ReturnType<typeof vi.fn>;
  deactivate: ReturnType<typeof vi.fn>;
};

const owner: Member = {memberId: 1, loginId: 'owner', email: 'owner@example.com', name: 'Owner', role: 'OWNER'};
const staff: Member = {memberId: 2, loginId: 'staff', email: 'staff@example.com', name: 'Staff', role: 'STAFF'};
const storeOne: Store = {id: 1, name: 'One', address: 'One street', phone: '010-0000-0001', businessType: 'Cafe', joinCode: 'ONE111', owner: true};
const storeTwo: Store = {id: 2, name: 'Two', address: 'Two street', phone: '010-0000-0002', businessType: 'Cafe', joinCode: 'TWO222', owner: true};

const harness = vi.hoisted((): Harness => ({
  clients: [],
  featureReloads: [],
  toastNotifications: [],
  member: {memberId: 0, loginId: '', email: '', name: '', role: 'STAFF'},
  stores: [],
  login: vi.fn(),
  getMe: vi.fn(),
  getStores: vi.fn(),
  getMyJoinRequests: vi.fn(),
  getStaff: vi.fn(),
  signup: vi.fn(),
  saveStore: vi.fn(),
  deleteStore: vi.fn(),
  joinStore: vi.fn(),
  updateMe: vi.fn(),
  selectInitialRole: vi.fn(),
  deleteMe: vi.fn(),
  getDashboard: vi.fn(),
  getNoticeRecords: vi.fn(),
  getNotifications: vi.fn(),
  markNoticeRead: vi.fn(),
  getNoticeReceipts: vi.fn(),
  markNotificationRead: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
}));

vi.mock('react-native', () => ({
  Image: 'Image',
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StatusBar: 'StatusBar',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  View: 'View',
}));

vi.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({children}: {readonly children: React.ReactNode}) => <>{children}</>,
  SafeAreaView: ({children}: {readonly children: React.ReactNode}) => <View>{children}</View>,
}));

vi.mock('../src/api/storeFlowApi', () => ({
  api: {
    login: harness.login,
    getMe: harness.getMe,
    getStores: harness.getStores,
    getMyJoinRequests: harness.getMyJoinRequests,
    getStaff: harness.getStaff,
    signup: harness.signup,
    saveStore: harness.saveStore,
    deleteStore: harness.deleteStore,
    joinStore: harness.joinStore,
    updateMe: harness.updateMe,
    selectInitialRole: harness.selectInitialRole,
    deleteMe: harness.deleteMe,
  },
}));

vi.mock('../src/components/BrandLogo', () => ({BrandLogo: () => null}));
vi.mock('../src/api/storesApi', () => ({storesApi: {getPendingJoinRequests: vi.fn(async () => [])}}));
vi.mock('../src/api/dashboardApi', () => ({dashboardApi: {getDashboard: harness.getDashboard}}));
vi.mock('../src/api/noticesApi', () => ({
  noticesApi: {
    getNoticeRecords: harness.getNoticeRecords,
    markNoticeRead: harness.markNoticeRead,
    getNoticeReceipts: harness.getNoticeReceipts,
  },
}));
vi.mock('../src/api/notificationsApi', () => ({
  createSyncedNotificationClient: (callbacks: LiveClientCallbacks) => {
    harness.clients.push(callbacks);
    return {activate: harness.activate, deactivate: harness.deactivate};
  },
  NotificationConnectionError: class NotificationConnectionError extends Error {},
  notificationsApi: {
    getNotifications: harness.getNotifications,
    markNotificationRead: harness.markNotificationRead,
  },
}));
vi.mock('../src/utils/errors', () => ({showError: vi.fn()}));

vi.mock('../src/components/BottomNav', () => ({
  BottomNav: ({onChange}: {readonly onChange: (route: AppRoute) => void}) => (
    <View>
      <Pressable accessibilityLabel="nav-more" onPress={() => onChange('more')}><Text>nav-more</Text></Pressable>
      <Pressable accessibilityLabel="nav-notices" onPress={() => onChange('notices')}><Text>nav-notices</Text></Pressable>
    </View>
  ),
}));
vi.mock('../src/components/LoadingOverlay', () => ({LoadingOverlay: () => <Text>loading</Text>}));
vi.mock('../src/screens/LoginScreen', () => ({
  LoginScreen: ({onLogin, onSignup}: {
    readonly onLogin: (loginId: string, password: string) => Promise<void>;
    readonly onSignup: (loginId: string, password: string, email: string, name: string, role: Member['role'], emailVerificationId: string) => Promise<void>;
  }) => (
    <View>
      <Pressable accessibilityLabel="login-owner" onPress={() => onLogin('owner', 'password')}><Text>login-owner</Text></Pressable>
      <Pressable accessibilityLabel="login-staff" onPress={() => onLogin('staff', 'password')}><Text>login-staff</Text></Pressable>
      <Pressable accessibilityLabel="signup-owner" onPress={() => onSignup('new-user', 'password123', 'new@example.com', 'New User', 'OWNER', 'c10cc253-cf9d-44c5-a44b-89aac393d64f')}><Text>signup-owner</Text></Pressable>
      <Pressable accessibilityLabel="signup-staff" onPress={() => onSignup('new-user', 'password123', 'new@example.com', 'New User', 'STAFF', 'c10cc253-cf9d-44c5-a44b-89aac393d64f')}><Text>signup-staff</Text></Pressable>
    </View>
  ),
}));
vi.mock('../src/screens/HomeScreen', () => ({HomeScreen: () => <Text>screen:home</Text>}));
vi.mock('../src/screens/MoreScreen', () => ({
  MoreScreen: ({onNavigate}: {readonly onNavigate: (route: AppRoute) => void}) => (
    <View>
      <Text>screen:more</Text>
      <Pressable accessibilityLabel="more-dashboard" onPress={() => onNavigate('dashboard')}><Text>more-dashboard</Text></Pressable>
      <Pressable accessibilityLabel="more-stores" onPress={() => onNavigate('stores')}><Text>more-stores</Text></Pressable>
      <Pressable accessibilityLabel="more-improvement" onPress={() => onNavigate('improvement')}><Text>more-improvement</Text></Pressable>
      <Pressable accessibilityLabel="more-notifications" onPress={() => onNavigate('notifications')}><Text>more-notifications</Text></Pressable>
    </View>
  ),
}));
vi.mock('../src/screens/StoreEntryScreen', () => ({StoreEntryScreen: () => <Text>screen:store-entry</Text>}));
vi.mock('../src/screens/StoreScreen', () => ({
  StoreScreen: ({stores, onSelect}: {readonly stores: readonly Store[]; readonly onSelect: (storeId: number) => void}) => (
    <View>{stores.map(store => <Pressable accessibilityLabel={`store-${store.id}`} key={store.id} onPress={() => onSelect(store.id)}><Text>{store.name}</Text></Pressable>)}</View>
  ),
}));
vi.mock('../src/screens/ProfileScreen', () => ({
  ProfileScreen: ({onLogout}: {readonly onLogout: () => void}) => <Pressable accessibilityLabel="logout" onPress={onLogout}><Text>logout</Text></Pressable>,
}));
vi.mock('../src/features/dashboard/DashboardScreen', () => ({
  DashboardScreen: ({dashboard, error, onRetry, onCreateStore}: {readonly dashboard?: Dashboard; readonly error?: string; readonly onRetry?: () => void; readonly onCreateStore?: () => void}) => (
    <View>
      <Text>{error ? `dashboard:error:${error}` : dashboard ? `dashboard:${dashboard.month}` : 'dashboard:loading'}</Text>
      <Pressable accessibilityLabel="dashboard-retry" onPress={onRetry}><Text>dashboard-retry</Text></Pressable>
      <Pressable accessibilityLabel="dashboard-stores" onPress={onCreateStore}><Text>dashboard-stores</Text></Pressable>
    </View>
  ),
}));
vi.mock('../src/features/workforce/WorkforceScreen', () => ({
  WorkforceScreen: ({initialTab}: {readonly initialTab?: 'attendance' | 'requests' | 'payroll'}) => <Text>{`workforce:${initialTab ?? 'attendance'}`}</Text>,
}));

function ReloadProbe({target, storeId, refreshToken = 0}: {readonly target: string; readonly storeId: number; readonly refreshToken?: number}) {
  useEffect(() => {
    harness.featureReloads.push(`${target}:${storeId}:${refreshToken}`);
  }, [refreshToken, storeId, target]);
  return <Text>{`${target}:${storeId}:${refreshToken}`}</Text>;
}

vi.mock('../src/features/issues/IssueWorkspace', () => ({IssueWorkspace: ({refreshToken, storeId, listHeader, listFooter}: {readonly refreshToken?: number; readonly storeId: number; readonly listHeader?: React.ReactNode; readonly listFooter?: React.ReactNode}) => <>{listHeader}<ReloadProbe refreshToken={refreshToken} target="issues" storeId={storeId} />{listFooter}</>}));
vi.mock('../src/features/inventory/InventoryScreen', () => ({InventoryScreen: ({refreshToken, storeId}: {readonly refreshToken?: number; readonly storeId: number}) => <ReloadProbe refreshToken={refreshToken} target="inventory" storeId={storeId} />}));
vi.mock('../src/features/insights/InsightsScreen', () => ({
  AnalyticsScreen: ({refreshToken, storeId}: {readonly refreshToken?: number; readonly storeId: number}) => <ReloadProbe refreshToken={refreshToken} target="insights" storeId={storeId} />,
  ImprovementScreen: ({refreshToken, storeId}: {readonly refreshToken?: number; readonly storeId: number}) => <ReloadProbe refreshToken={refreshToken} target="insights" storeId={storeId} />,
}));
vi.mock('../src/features/notices/NoticeViews', () => ({
  NoticeDetail: () => <Text>screen:notice-detail</Text>,
  NoticeList: ({notices, onOpen}: {readonly notices: readonly NoticeResponse[]; readonly onOpen: (notice: NoticeResponse) => void}) => (
    <View>
      <Text>screen:notices</Text>
      {notices.map(notice => (
        <Pressable accessibilityLabel={`notice-${notice.noticeId}`} key={notice.noticeId} onPress={() => onOpen(notice)}>
          <Text>{notice.title}</Text>
        </Pressable>
      ))}
    </View>
  ),
}));
vi.mock('../src/features/notifications/NotificationViews', () => ({
  LiveToast: ({notification}: {readonly notification: Notification}) => {
    useEffect(() => {
      harness.toastNotifications.push(notification.notificationId);
    }, [notification]);
    return <Text>{`live-toast:${notification.notificationId}`}</Text>;
  },
  NotificationInbox: ({notifications}: {readonly notifications: readonly Notification[]}) => <Text>{`inbox:${notifications.length}`}</Text>,
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

function dashboard(month: string): Dashboard {
  return {
    month,
    overall: {
      unresolvedIssues: 0,
      staleIssues: 0,
      lowStockItems: 0,
      recommendedOrderQuantity: 0,
      pendingRequests: 0,
      approvedMinutes: 0,
      estimatedPreTaxKrw: 0,
    },
    stores: [],
  };
}

function notification(type: Notification['type'], notificationId = 1): Notification {
  return {notificationId, type, title: 'Live event', body: 'Reload owner', read: false, createdAt: '2026-08-03T10:00:00+09:00', readAt: null};
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason?: unknown) => void = () => undefined;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return {promise, resolve, reject};
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function render(route: AppRoute): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(<AppContent initialRoute={route} />);
  });
  if (!renderer) throw new Error('Renderer was not created.');
  return renderer;
}

function control(root: ReactTestInstance, label: string): ReactTestInstance {
  const found = root.findAll(node => node.props.accessibilityLabel === label).at(-1);
  if (!found) throw new Error(`Control not found: ${label}`);
  return found;
}

function visibleText(root: ReactTestInstance, value: string): ReactTestInstance[] {
  return root.findAll(node => node.type === Text && node.children.join('') === value);
}

async function press(root: ReactTestInstance, label: string): Promise<void> {
  await act(async () => {
    await control(root, label).props.onPress();
  });
  await flush();
}

describe('AppContent route and session integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    harness.clients.length = 0;
    harness.featureReloads.length = 0;
    harness.toastNotifications.length = 0;
    harness.member = owner;
    harness.stores = [storeOne];
    harness.login.mockImplementation(async () => ({accessToken: 'token-one', member: harness.member}));
    harness.getMe.mockImplementation(async () => harness.member);
    harness.getStores.mockImplementation(async () => harness.stores);
    harness.getMyJoinRequests.mockResolvedValue([]);
    harness.getStaff.mockResolvedValue([]);
    harness.getDashboard.mockResolvedValue(dashboard('2026-08'));
    harness.getNoticeRecords.mockResolvedValue([]);
    harness.getNotifications.mockResolvedValue([]);
    harness.markNoticeRead.mockResolvedValue({noticeId: 1, readAt: '2026-08-03T10:00:00+09:00'});
    harness.getNoticeReceipts.mockResolvedValue([]);
    harness.markNotificationRead.mockImplementation(async () => notification('NOTICE_CREATED'));
  });

  it.each(['OWNER', 'STAFF'] as const)('passes verified signup proof for %s without entering social onboarding', async role => {
    harness.member = role === 'OWNER' ? owner : staff;
    harness.signup.mockResolvedValue(harness.member);
    const screen = await render('home');
    await press(screen.root, role === 'OWNER' ? 'signup-owner' : 'signup-staff');
    expect(harness.signup).toHaveBeenCalledWith({
      loginId: 'new-user', password: 'password123', email: 'new@example.com', name: 'New User', role,
      emailVerificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f',
    });
    expect(harness.login).toHaveBeenCalledWith('new-user', 'password123');
    expect(harness.getStores).toHaveBeenCalledWith('token-one');
    expect(visibleText(screen.root, '어떻게 시작할까요?')).toHaveLength(0);
    await act(async () => screen.unmount());
  });

  it('keeps failed verified signup out of the authenticated app', async () => {
    harness.signup.mockRejectedValueOnce(new Error('Email verification expired'));
    const screen = await render('home');
    await press(screen.root, 'signup-owner');
    expect(harness.login).not.toHaveBeenCalled();
    expect(harness.getStores).not.toHaveBeenCalled();
    expect(visibleText(screen.root, 'screen:home')).toHaveLength(0);
    expect(control(screen.root, 'signup-owner')).toBeTruthy();
    await act(async () => screen.unmount());
  });
  it.each(['OWNER', 'STAFF'] as const)('requires a first-login role choice and persists %s before entering the app', async role => {
    harness.member = {...staff, loginId: 'social_test', roleSelectionRequired: true};
    const screen = await render('home');
    await press(screen.root, 'login-owner');
    expect(harness.getStores).not.toHaveBeenCalled();
    expect(visibleText(screen.root, '어떻게 시작할까요?')).toHaveLength(1);
    harness.selectInitialRole.mockImplementation(async () => {
      harness.member = {...harness.member, role, roleSelectionRequired: false};
      return harness.member;
    });
    await press(screen.root, role === 'OWNER' ? '사장으로 시작' : '알바로 시작');
    expect(harness.selectInitialRole).toHaveBeenCalledWith('token-one', role);
    expect(harness.getStores).toHaveBeenCalled();
    expect(visibleText(screen.root, '어떻게 시작할까요?')).toHaveLength(0);
    await act(async () => screen.unmount());
  });

  it('opens the OWNER payroll route with the payroll tab selected', async () => {
    // Given: an OWNER has an accessible store and enters the payroll deep route.
    const screen = await render('payroll');

    // When: the OWNER completes login.
    await press(screen.root, 'login-owner');

    // Then: the central route passes the payroll selection to the workforce owner.
    expect(visibleText(screen.root, 'workforce:payroll')).toHaveLength(1);
    screen.unmount();
  });

  it('opens the app and selects a store on Android without a browser location', async () => {
    const previousOS = Platform.OS;
    const previousWindow = globalThis.window;
    Platform.OS = 'android';
    vi.stubGlobal('window', {});
    try {
      const screen = await render('home');
      await press(screen.root, 'login-owner');
      expect(visibleText(screen.root, 'screen:home')).toHaveLength(1);
      expect(harness.getStaff).toHaveBeenCalledWith('token-one', storeOne.id);
      await act(async () => screen.unmount());
    } finally {
      Platform.OS = previousOS;
      vi.stubGlobal('window', previousWindow);
    }
  });

  it('consumes the OAuth callback from the browser URL on web', async () => {
    const previousWindow = globalThis.window;
    const replaceState = vi.fn();
    vi.stubGlobal('window', {
      location: {hash: '#accessToken=web-test-token', pathname: '/', search: ''},
      history: {replaceState},
    });
    try {
      const screen = await render('home');
      expect(replaceState).toHaveBeenCalledWith(null, '', '/');
      expect(harness.getMe).toHaveBeenCalledWith('web-test-token');
      expect(visibleText(screen.root, 'screen:home')).toHaveLength(1);
      await act(async () => screen.unmount());
    } finally {
      vi.stubGlobal('window', previousWindow);
    }
  });

  it('returns to the notice list after leaving a notice detail', async () => {
    const now = '2026-08-03T10:00:00+09:00';
    const notice: NoticeResponse = {
      noticeId: 1, storeId: 1, writerId: owner.memberId, title: '공지', content: '내용',
      pinned: false, hasPhoto: false, createdAt: now, updatedAt: now, readAt: now, readCount: 1, targetCount: 1,
    };
    harness.getNoticeRecords.mockResolvedValue([notice]);
    const screen = await render('notices');
    try {
      await press(screen.root, 'login-owner');
      await press(screen.root, 'notice-1');
      expect(visibleText(screen.root, 'screen:notice-detail')).toHaveLength(1);

      await press(screen.root, 'nav-more');
      await press(screen.root, 'nav-notices');
      expect(visibleText(screen.root, 'screen:notices')).toHaveLength(1);
      expect(visibleText(screen.root, 'screen:notice-detail')).toHaveLength(0);
    } finally {
      await act(async () => screen.unmount());
    }
  });

  it('recovers a STAFF direct request for an OWNER-only dashboard to More', async () => {
    // Given: a STAFF member enters the OWNER-only dashboard route directly.
    harness.member = staff;
    const screen = await render('dashboard');

    // When: the STAFF member completes login.
    await press(screen.root, 'login-staff');

    // Then: the forbidden route is replaced with the allowed More surface.
    expect(visibleText(screen.root, 'screen:more')).toHaveLength(1);
    expect(visibleText(screen.root, 'dashboard:loading')).toHaveLength(0);
    screen.unmount();
  });

  it('keeps a signed-in user without stores in the store-entry route', async () => {
    // Given: an OWNER has no selectable stores after login.
    harness.stores = [];
    const screen = await render('issues');

    // When: the owner completes login.
    await press(screen.root, 'login-owner');

    // Then: no feature route is rendered before the store-entry recovery surface.
    expect(visibleText(screen.root, 'screen:store-entry')).toHaveLength(1);
    expect(visibleText(screen.root, 'issues:1')).toHaveLength(0);
    screen.unmount();
  });

  it('replaces pending bootstrap content with the loading state', async () => {
    const me = deferred<Member>();
    const stores = deferred<readonly Store[]>();
    harness.getMe.mockImplementation(() => me.promise);
    harness.getStores.mockImplementation(() => stores.promise);
    const screen = await render('home');

    await act(async () => {
      control(screen.root, 'login-owner').props.onPress();
      await Promise.resolve();
    });

    expect(visibleText(screen.root, 'loading')).toHaveLength(1);
    expect(visibleText(screen.root, 'screen:store-entry')).toHaveLength(0);
    await act(async () => {
      me.resolve(owner);
      stores.resolve([]);
      await Promise.resolve();
    });
    screen.unmount();
  });

  it('drops a stale dashboard response when a multi-store selection changes mid-request', async () => {
    // Given: the first store dashboard request is pending for an OWNER with two stores.
    harness.stores = [storeOne, storeTwo];
    const stale = deferred<Dashboard>();
    const fresh = deferred<Dashboard>();
    harness.getDashboard.mockImplementationOnce(() => stale.promise).mockImplementationOnce(() => fresh.promise);
    const screen = await render('dashboard');
    await press(screen.root, 'login-owner');
    expect(harness.getDashboard).toHaveBeenCalledTimes(1);

    // When: the owner selects store two before the first response arrives.
    await press(screen.root, 'dashboard-stores');
    await press(screen.root, 'store-2');
    await flush();
    expect(harness.getDashboard).toHaveBeenCalledTimes(2);
    await act(async () => stale.resolve(dashboard('stale')));
    await flush();
    await press(screen.root, 'nav-more');
    await press(screen.root, 'more-dashboard');

    // Then: the old response is invisible and only the new store response becomes observable.
    expect(visibleText(screen.root, 'dashboard:stale')).toHaveLength(0);
    await act(async () => fresh.resolve(dashboard('fresh')));
    await flush();
    expect(visibleText(screen.root, 'dashboard:fresh')).toHaveLength(1);
    screen.unmount();
  });

  it('disconnects the live notification client and invalidates its scope on logout', async () => {
    // Given: an OWNER is connected to a selected store and profile route.
    const screen = await render('profile');
    await press(screen.root, 'login-owner');
    expect(harness.activate).toHaveBeenCalledTimes(1);
    const disconnectsBeforeLogout = harness.deactivate.mock.calls.length;

    // When: the owner logs out.
    await press(screen.root, 'logout');

    // Then: the socket client is deactivated and the login surface replaces authenticated state.
    expect(harness.deactivate).toHaveBeenCalledTimes(disconnectsBeforeLogout + 1);
    expect(visibleText(screen.root, 'login-owner')).toHaveLength(1);
    screen.unmount();
  });

  it('recovers dashboard loading after an offline failure without changing stores', async () => {
    // Given: the initial dashboard request fails while the selected store remains valid.
    harness.getDashboard.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(dashboard('recovered'));
    const screen = await render('dashboard');
    await press(screen.root, 'login-owner');

    // When: the owner retries the failed dashboard request.
    expect(visibleText(screen.root, 'dashboard:error:offline')).toHaveLength(1);
    await press(screen.root, 'dashboard-retry');

    // Then: a new request succeeds and replaces the offline recovery state.
    expect(harness.getDashboard).toHaveBeenCalledTimes(2);
    expect(visibleText(screen.root, 'dashboard:recovered')).toHaveLength(1);
    screen.unmount();
  });

  it('reloads issue data after reconnect recovery', async () => {
    // Given: the issues route is mounted for an OWNER and its live client is active.
    const screen = await render('issues');
    await press(screen.root, 'login-owner');

    // When: reconnect REST recovery returns issue-owned notifications in a different delivery order.
    await act(async () => {
      harness.clients.at(-1)?.onResync([notification('ISSUE_COMMENTED', 2), notification('ISSUE_ASSIGNED', 1)]);
      harness.clients.at(-1)?.onReconnect();
    });
    await flush();

    // Then: the active feature reloads once after catch-up completes.
    expect(harness.featureReloads).toEqual(['issues:1:0', 'issues:1:1']);
    screen.unmount();
  });

  it('handles a duplicate live issue delivery as one inbox item, toast, and data reload', async () => {
    // Given: the issues route is mounted for an OWNER and its live client is active.
    const screen = await render('issues');
    await press(screen.root, 'login-owner');

    // When: STOMP redelivers the same event identifier.
    await act(async () => harness.clients.at(-1)?.onNotification(notification('ISSUE_ASSIGNED')));
    await act(async () => harness.clients.at(-1)?.onStoreUpdate({type: 'ISSUE_ASSIGNED', storeId: 1}));
    await flush();
    await act(async () => harness.clients.at(-1)?.onNotification(notification('ISSUE_ASSIGNED')));
    await flush();
    await press(screen.root, 'nav-more');
    await press(screen.root, 'more-notifications');

    // Then: idempotency keeps one user-visible notification and one affected-feature reload.
    expect(visibleText(screen.root, 'inbox:1')).toHaveLength(1);
    expect(harness.toastNotifications).toEqual([1]);
    expect(harness.featureReloads).toEqual(['issues:1:0', 'issues:1:1']);
    screen.unmount();
  });

  it('refreshes only the inventory feature after an inventory store update', async () => {
    // Given: the inventory route is mounted for an OWNER.
    const screen = await render('inventory');
    await press(screen.root, 'login-owner');

    // When: the live client receives an inventory-owned notification.
    await act(async () => harness.clients.at(-1)?.onStoreUpdate({type: 'INVENTORY_UPDATED', storeId: 1}));
    await flush();

    // Then: only the inventory refresh token advances.
    expect(harness.featureReloads).toEqual(['inventory:1:0', 'inventory:1:1']);
    screen.unmount();
  });

  it('refreshes only the analytics feature after an analytics store update', async () => {
    // Given: the analytics route is mounted for an OWNER.
    const screen = await render('analytics');
    await press(screen.root, 'login-owner');

    // When: the live client receives an analytics-owned notification.
    await act(async () => harness.clients.at(-1)?.onStoreUpdate({type: 'ANALYTICS_UPDATED', storeId: 1}));
    await flush();

    // Then: only the insights refresh token advances.
    expect(harness.featureReloads).toEqual(['insights:1:0', 'insights:1:1']);
    screen.unmount();
  });

  it('opens the improvement report from a permitted More route', async () => {
    // Given: a STAFF member with an accessible store is on More.
    harness.member = staff;
    const screen = await render('more');
    await press(screen.root, 'login-staff');

    // When: the member chooses the improvement report.
    await press(screen.root, 'more-improvement');

    // Then: the report feature is mounted through central route authorization.
    expect(visibleText(screen.root, 'insights:1:0')).toHaveLength(1);
    screen.unmount();
  });

  it('ignores store updates and reconnect callbacks from a logged-out client', async () => {
    const screen = await render('profile');
    await press(screen.root, 'login-owner');
    const oldClient = harness.clients.at(-1);
    if (!oldClient) throw new Error('Expected an active notification client.');
    await press(screen.root, 'logout');
    harness.getStores.mockClear();
    harness.getMyJoinRequests.mockClear();

    await act(async () => {
      oldClient.onStoreUpdate({type: 'STORE_REFRESH', storeId: 1});
      oldClient.onReconnect();
    });
    await flush();

    expect(harness.getStores).not.toHaveBeenCalled();
    expect(harness.getMyJoinRequests).not.toHaveBeenCalled();
    expect(visibleText(screen.root, 'login-owner')).toHaveLength(1);
    screen.unmount();
  });

  it('opens the approved store when a waiting STAFF member receives approval', async () => {
    harness.member = staff;
    harness.stores = [];
    const screen = await render('home');
    await press(screen.root, 'login-staff');
    expect(visibleText(screen.root, 'screen:store-entry')).toHaveLength(1);

    harness.stores = [{...storeOne, owner: false}];
    await act(async () => harness.clients.at(-1)?.onStoreUpdate({type: 'STORE_JOIN_APPROVED', storeId: 1}));
    await flush();

    expect(visibleText(screen.root, 'screen:home')).toHaveLength(1);
    expect(visibleText(screen.root, 'screen:store-entry')).toHaveLength(0);
    screen.unmount();
  });
});
