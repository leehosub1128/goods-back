import {notificationTypeSchema, type Notification, type StoreRealtimeUpdate} from './src/features/notifications/model';
import {readSession, saveSession, clearSession} from './src/authSession';
import {onSessionExpired} from './src/api/authEvents';
import {alert} from './src/utils/alert';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useFonts} from 'expo-font';
import {Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {KeyboardViewport} from './src/components/KeyboardViewport';
import {api, type Dashboard, type LoginResult} from './src/api/storeFlowApi';
import {storesApi} from './src/api/storesApi';
import {dashboardApi} from './src/api/dashboardApi';
import {isStoreResponseCurrent, notificationRefreshTarget, notificationRoute, routeFor, type AppRoute, type FeatureReloadTarget, type StoreRequestScope} from './src/appNavigation';
import {AppIcon} from './src/components/AppIcon';
import {BottomNav} from './src/components/BottomNav';
import {BrandLogo} from './src/components/BrandLogo';
import {LoadingOverlay} from './src/components/LoadingOverlay';
import {PopIn, PressableScale, ScreenStack, TouchIndicatorLayer, Wiggle, type TransitionKind} from './src/components/motion';
import {DashboardScreen} from './src/features/dashboard/DashboardScreen';
import {CalendarScreen} from './src/features/calendar/CalendarScreen';
import {ChecklistScreen} from './src/features/checklists/ChecklistScreen';
import {AnalyticsScreen, ImprovementScreen} from './src/features/insights/InsightsScreen';
import {formatDate} from './src/features/insights/periodRange';
import {InventoryScreen} from './src/features/inventory/InventoryScreen';
import {IssueWorkspace} from './src/features/issues/IssueWorkspace';
import type {StaffOption} from './src/features/issues/workspaceTypes';
import {NoticeCompose, NoticeDetail, NoticeList} from './src/features/notices/NoticeViews';
import {useNoticeCenter} from './src/features/notices/useNoticeCenter';
import {NotificationPreferencesScreen} from './src/features/notifications/NotificationPreferencesScreen';
import {LiveToast, NotificationInbox} from './src/features/notifications/NotificationViews';
import {StaffDirectory} from './src/features/workforce/StaffDirectory';
import {WorkforceScreen} from './src/features/workforce/WorkforceScreen';
import {applyKoreanWordBreak} from './src/theme/webTextWrapping';
import {HomeScreen} from './src/screens/HomeScreen';
import {LoginScreen} from './src/screens/LoginScreen';
import {SocialRoleScreen} from './src/screens/SocialRoleScreen';
import {beginWebSocialLogin, completeWebSocialLogin} from './src/api/socialLogin';
import {MoreScreen} from './src/screens/MoreScreen';
import {ProfileScreen} from './src/screens/ProfileScreen';
import {StoreEntryScreen} from './src/screens/StoreEntryScreen';
import {StoreScreen} from './src/screens/StoreScreen';
import {palette, radius, spacing, typography} from './src/theme/palette';
import type {Member, MemberRole, Store, StoreJoinRequest} from './src/types/models';
import {showError} from './src/utils/errors';

const rootRoutes: readonly string[] = ['home', 'issues', 'notices', 'more', 'entry'];
// Only these scroll for themselves; every other screen sits in the shell's ScrollView.
const ownScrollRoutes: readonly AppRoute[] = ['issues', 'inventory', 'analytics', 'improvement', 'dashboard', 'calendar', 'checklists'];
const selfHeaderRoutes: readonly AppRoute[] = ['calendar', 'checklists', 'attendance', 'payroll', 'inventory', 'analytics', 'improvement', 'stores', 'profile', 'dashboard', 'staffDirectory', 'notificationSettings'];

function currentMonth(): string {
  return new Date().toLocaleDateString('sv-SE', {timeZone: 'Asia/Seoul'}).slice(0, 7);
}

export function AppContent({initialRoute = 'home'}: {readonly initialRoute?: AppRoute}) {
  const [token, setToken] = useState('');
  const [restoring, setRestoring] = useState(true);
  const [route, setRoute] = useState<AppRoute>(initialRoute);
  const [loading, setLoading] = useState(false);
  const [member, setMember] = useState<Member | null>(null);
  const [stores, setStores] = useState<readonly Store[]>([]);
  const [joinRequests, setJoinRequests] = useState<readonly StoreJoinRequest[]>([]);
  const [pendingJoinRequestCount, setPendingJoinRequestCount] = useState(0);
  const [selectedStoreId, setSelectedStoreId] = useState<number | null>(null);
  const [notificationSettingsStoreId, setNotificationSettingsStoreId] = useState<number | null>(null);
  const [notificationSettingsReturnRoute, setNotificationSettingsReturnRoute] = useState<'more' | 'stores'>('more');
  const [staff, setStaff] = useState<readonly StaffOption[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard>();
  const [dashboardError, setDashboardError] = useState<string>();
  const [dashboardReload, setDashboardReload] = useState(0);
  const [issueRegisterToken, setIssueRegisterToken] = useState(0);
  const [registerOnOpen, setRegisterOnOpen] = useState(false);
  const [subScreenReturn, setSubScreenReturn] = useState<AppRoute>('more');
  const [issueReturnRoute, setIssueReturnRoute] = useState<AppRoute | null>(null);
  const [staffRefreshToken, setStaffRefreshToken] = useState(0);
  const [targetIssue, setTargetIssue] = useState<{storeId: number; issueId: number; openedAt: number} | null>(null);
  const [featureRefreshTokens, setFeatureRefreshTokens] = useState<Readonly<Record<FeatureReloadTarget, number>>>({
    issues: 0,
    inventory: 0,
    workforce: 0,
    insights: 0,
  });
  const returningToCaller = useRef(false);
  const storeScope = useRef<StoreRequestScope>({storeId: null, generation: 0, token: ''});

  useEffect(() => {
    let cancelled = false;
    if (Platform.OS === 'web' && typeof window !== 'undefined' &&
        (window.location.pathname === '/oauth/callback' || window.location.hash?.includes('accessToken='))) {
      setRestoring(false);
      return;
    }
    void readSession().then(async saved => {
      if (!saved || cancelled || storeScope.current.token) return;
      try {
        const me = await api.getMe(saved);
        if (cancelled || storeScope.current.token) return;
        setToken(saved);
        setMember(me);
        await bootstrap(saved, me);
      } catch {
        if (!cancelled) await clearSession().catch(() => {});
      }
    }).finally(() => { if (!cancelled) setRestoring(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { returningToCaller.current = false; }, [route]);

  useEffect(() => onSessionExpired(expiredToken => {
    if (storeScope.current.token !== expiredToken) return;
    logout();
    alert('로그인 만료', '안전한 이용을 위해 다시 로그인해 주세요.');
  }), []);

  const selectedStore = stores.find(store => store.id === selectedStoreId) ?? null;

  function selectStore(storeId: number | null, authToken = token): StoreRequestScope {
    const next = {storeId, generation: storeScope.current.generation + 1, token: authToken};
    storeScope.current = next;
    setSelectedStoreId(storeId);
    setDashboard(undefined);
    setDashboardError(undefined);
    return next;
  }

  async function bootstrap(authToken: string, loginMember: Member) {
    const scope = selectStore(null, authToken);
    setLoading(true);
    try {
      if (loginMember.roleSelectionRequired) {
        setMember(loginMember);
        setStores([]);
        setJoinRequests([]);
        return;
      }
      const [me, nextStores, nextJoinRequests] = await Promise.all([
        api.getMe(authToken), api.getStores(authToken), api.getMyJoinRequests(authToken),
      ]);
      if (storeScope.current.token !== scope.token) return;
      setMember(me ?? loginMember);
      setStores(nextStores);
      setJoinRequests(nextJoinRequests);
      const query = Platform.OS === 'web' && typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search) : null;
      const linkedStore = Number(query?.get('storeId'));
      const linkedType = notificationTypeSchema.safeParse(query?.get('notificationType'));
      if (linkedType.success && nextStores.some(store => store.id === linkedStore)) {
        selectStore(linkedStore, authToken);
        setRoute(notificationRoute(linkedType.data));
        const issueId = Number(query?.get('issueId'));
        if (Number.isSafeInteger(issueId) && issueId > 0) setTargetIssue({storeId: linkedStore, issueId, openedAt: Date.now()});
        window.history.replaceState(null, '', window.location.pathname);
      } else selectStore(nextStores[0]?.id ?? null, authToken);
    } catch (error) {
      showError(error);
    } finally {
      if (storeScope.current.token === scope.token) setLoading(false);
    }
  }

  const loadStores = useCallback(async (authToken = token) => {
    const nextStores = await api.getStores(authToken);
    setStores(nextStores);
    const current = nextStores.some(store => store.id === selectedStoreId) ? selectedStoreId : nextStores[0]?.id ?? null;
    selectStore(current, authToken);
    return nextStores;
  }, [selectedStoreId, token]);

  const loadJoinRequests = useCallback(async (authToken = token) => {
    const nextRequests = await api.getMyJoinRequests(authToken);
    setJoinRequests(nextRequests);
    return nextRequests;
  }, [token]);

  const refreshStoreMembership = useCallback(async () => {
    await Promise.all([loadStores(), loadJoinRequests()]);
  }, [loadJoinRequests, loadStores]);
  const refreshPendingJoinRequestCount = useCallback(async () => {
    if (!token || member?.role !== 'OWNER' || selectedStoreId === null) {
      setPendingJoinRequestCount(0);
      return;
    }
    const requestScope = storeScope.current;
    const requests = await storesApi.getPendingJoinRequests(token, selectedStoreId);
    if (isStoreResponseCurrent(requestScope, storeScope.current)) setPendingJoinRequestCount(requests.length);
  }, [member?.role, selectedStoreId, token]);
  useEffect(() => {
    setPendingJoinRequestCount(0);
    void refreshPendingJoinRequestCount().catch(() => undefined);
  }, [refreshPendingJoinRequestCount]);
  const handleStoreRealtimeUpdate = useCallback((update: StoreRealtimeUpdate) => {
    if (update.type === 'STORE_REFRESH') {
      void loadStores().catch(showError);
      if (update.storeId === selectedStoreId) {
        setFeatureRefreshTokens(current => ({
          issues: current.issues + 1,
          inventory: current.inventory + 1,
          workforce: current.workforce + 1,
          insights: current.insights + 1,
        }));
      }
      if (member?.role === 'OWNER') setDashboardReload(current => current + 1);
      return;
    }
    if (update.type === 'STORE_MEMBERSHIP_REFRESH') {
      void refreshStoreMembership().catch(showError);
      return;
    }
    if (update.type === 'STORE_JOIN_APPROVED' || update.type === 'STORE_JOIN_REJECTED' || update.type === 'STORE_ACCESS_REVOKED') {
      void refreshStoreMembership().catch(showError);
    }
    if (update.type === 'STORE_JOIN_REQUESTED' && update.storeId === selectedStoreId) {
      setStaffRefreshToken(current => current + 1);
      void refreshPendingJoinRequestCount().catch(showError);
    }
    if (update.storeId !== selectedStoreId) return;
    const target = notificationRefreshTarget(update.type);
    if (target) setFeatureRefreshTokens(current => ({...current, [target]: current[target] + 1}));
    if (member?.role === 'OWNER') setDashboardReload(current => current + 1);
  }, [loadStores, member?.role, refreshPendingJoinRequestCount, refreshStoreMembership, selectedStoreId]);
  const handleRealtimeReconnect = useCallback(() => {
    setFeatureRefreshTokens(current => ({
      issues: current.issues + 1,
      inventory: current.inventory + 1,
      workforce: current.workforce + 1,
      insights: current.insights + 1,
    }));
    if (member?.role === 'OWNER') setDashboardReload(current => current + 1);
    void refreshStoreMembership().catch(showError);
    void refreshPendingJoinRequestCount().catch(() => undefined);
  }, [member?.role, refreshPendingJoinRequestCount, refreshStoreMembership]);
  const noticeCenter = useNoticeCenter({
    token,
    storeId: selectedStoreId,
    memberId: member?.memberId ?? 0,
    memberRole: member?.role ?? 'STAFF',
    onStoreUpdate: handleStoreRealtimeUpdate,
    onRealtimeReconnect: handleRealtimeReconnect,
  });

  async function handleLogin(loginId: string, password: string) {
    setLoading(true);
    try {
      const result: LoginResult = await api.login(loginId, password);
      await saveSession(result.accessToken).catch(() => alert('로그인 유지', '이 기기에 로그인을 저장하지 못했습니다. 현재 로그인은 계속 사용할 수 있습니다.'));
      setToken(result.accessToken);
      setMember(result.member);
      await bootstrap(result.accessToken, result.member);
    } catch (error) {
      showError(error);
      setLoading(false);
    }
  }

  async function handleSignup(loginId: string, password: string, email: string, name: string, role: MemberRole, emailVerificationId: string) {
    setLoading(true);
    try {
      await api.signup({loginId, password, email, name, role, emailVerificationId});
      const result = await api.login(loginId, password);
      await saveSession(result.accessToken).catch(() => alert('로그인 유지', '이 기기에 로그인을 저장하지 못했습니다. 현재 로그인은 계속 사용할 수 있습니다.'));
      setToken(result.accessToken);
      setMember(result.member);
      await bootstrap(result.accessToken, result.member);
    } catch (error) {
      showError(error);
      setLoading(false);
    }
  }

  async function handleOAuthToken(authToken: string) {
    try {
      const loginMember = await api.getMe(authToken);
      await saveSession(authToken).catch(() => alert('로그인 유지', '이 기기에 로그인을 저장하지 못했습니다. 현재 로그인은 계속 사용할 수 있습니다.'));
      setToken(authToken);
      setMember(loginMember);
      await bootstrap(authToken, loginMember);
    } catch (error) {
      showError(error);
    }
  }

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (window.location.pathname === '/oauth/callback') {
      setLoading(true);
      void completeWebSocialLogin().then(authToken => {
        if (authToken) return handleOAuthToken(authToken);
      }).catch(showError).finally(() => setLoading(false));
      return;
    }
    const params = new URLSearchParams(window.location.hash.slice(1));
    const authToken = params.get('accessToken');
    const oauthError = params.get('oauthError');
    if (authToken || oauthError) window.history.replaceState(null, '', window.location.pathname);
    if (authToken) void handleOAuthToken(authToken);
    if (oauthError) alert('소셜 로그인 실패', oauthError);
  }, []);

  async function saveStore(store: Store) {
    try {
      const saved = await api.saveStore(token, store);
      await loadStores(token);
      selectStore(saved.id || null, token);
    } catch (error) {
      showError(error);
    }
  }

  async function deleteStore(id: number) {
    try {
      await api.deleteStore(token, id);
      await loadStores(token);
    } catch (error) {
      showError(error);
    }
  }

  async function leaveStore(id: number) {
    try { await api.leaveStore(token, id); await loadStores(token); } catch (error) { showError(error); }
  }

  async function rotateJoinCode(id: number) {
    try { await api.rotateJoinCode(token, id); await loadStores(token); } catch (error) { showError(error); }
  }

  async function joinStore(joinCode: string) {
    try {
      const request = await api.joinStore(token, joinCode);
      await refreshStoreMembership();
      alert('합류 요청 완료', `${request.storeName} 사장님의 승인을 기다려 주세요.`);
    } catch (error) {
      showError(error);
    }
  }

  async function updateProfile(nextMember: Member) {
    try {
      setMember(await api.updateMe(token, nextMember));
    } catch (error) {
      showError(error);
      throw error;
    }
  }

  function logout() {
    setTargetIssue(null);
    void clearSession().catch(() => alert('로그아웃', '저장된 로그인 삭제에 실패했습니다. 공유 기기라면 앱 데이터를 삭제해 주세요.'));
    selectStore(null, '');
    setToken('');
    setMember(null);
    setStores([]);
    setJoinRequests([]);
    setRoute('home');
  }

  async function deleteProfile(password: string) {
    try {
      await api.deleteMe(token, password);
      logout();
    } catch (error) {
      showError(error);
    }
  }

  useEffect(() => {
    if (!token || member?.role !== 'OWNER' || selectedStoreId === null) return;
    const request = storeScope.current;
    setDashboardError(undefined);
    void dashboardApi.getDashboard(token, currentMonth()).then(nextDashboard => {
      if (isStoreResponseCurrent(request, storeScope.current)) setDashboard(nextDashboard);
    }).catch(error => {
      if (isStoreResponseCurrent(request, storeScope.current)) setDashboardError(error instanceof Error ? error.message : '대시보드를 불러오지 못했습니다.');
    });
  }, [dashboardReload, member?.role, selectedStoreId, token]);

  useEffect(() => {
    if (!token || member?.role !== 'OWNER' || selectedStoreId === null) { setStaff([]); return; }
    const request = storeScope.current;
    void api.getStaff(token, selectedStoreId).then(nextStaff => {
      if (isStoreResponseCurrent(request, storeScope.current)) setStaff(nextStaff);
    }).catch(() => {
      if (isStoreResponseCurrent(request, storeScope.current)) setStaff([]);
    });
  }, [member?.role, selectedStoreId, token]);

  if (!token || !member) {
    return <LoginScreen loading={loading || restoring} onLogin={handleLogin} onSignup={handleSignup} onSocialLogin={provider => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') { alert('로그인 안내', '현재 Google과 카카오 로그인은 웹 테스트 버전에서 사용할 수 있습니다.'); return; }
      setLoading(true);
      void beginWebSocialLogin(provider).catch(showError).finally(() => setLoading(false));
    }} />;
  }

  const hasStores = stores.length > 0;
  if (member.roleSelectionRequired) {
    return <SocialRoleScreen onLogout={logout} onSelect={async role => {
      const updated = await api.selectInitialRole(token, role);
      setMember(updated);
      await bootstrap(token, updated);
    }}/>;
  }
  const safeRoute = routeFor(member.role, route);
  const navigate = (nextRoute: AppRoute) => {
    const resolved = routeFor(member.role, nextRoute);
    if (resolved === 'notices') {
      noticeCenter.closeCompose();
      noticeCenter.closeNotice();
    }
    if (resolved === 'stores') void loadJoinRequests().catch(showError);
    if (resolved === 'notificationSettings') {
      setNotificationSettingsStoreId(selectedStoreId);
      setNotificationSettingsReturnRoute('more');
    }
    if (resolved === 'dashboard') setDashboardReload(current => current + 1);
    if ((resolved === 'calendar' || resolved === 'checklists') && rootRoutes.includes(safeRoute)) setSubScreenReturn(safeRoute);
    setRoute(resolved);
  };
  const openStoreNotificationSettings = (storeId: number) => {
    setNotificationSettingsStoreId(storeId);
    setNotificationSettingsReturnRoute('stores');
    setRoute('notificationSettings');
  };
  const openNotification = (notification: Notification) => {
    if (notification.type === 'STORE_JOIN_REQUESTED' && notification.storeId !== null && notification.storeId !== undefined) {
      if (!stores.some(store => store.id === notification.storeId)) return;
      selectStore(notification.storeId);
      setRoute('staffDirectory');
      noticeCenter.dismissToast();
      return;
    }
    if (notification.type === 'STORE_JOIN_APPROVED') {
      void refreshStoreMembership().then(() => {
        if (notification.storeId !== null && notification.storeId !== undefined) selectStore(notification.storeId);
        setRoute('home');
      }).catch(showError);
      noticeCenter.dismissToast();
      return;
    }
    if (notification.type === 'STORE_JOIN_REJECTED' || notification.type === 'STORE_ACCESS_REVOKED') {
      void refreshStoreMembership().then(() => setRoute('stores')).catch(showError);
      noticeCenter.dismissToast();
      return;
    }
    const storeId = notification.storeId ?? selectedStoreId;
    if (storeId === null || !stores.some(store => store.id === storeId)) {
      alert('매장 접근', '더 이상 접근할 수 없는 매장의 알림입니다.');
      return;
    }
    selectStore(storeId);
    setTargetIssue(notification.issueId ? {storeId, issueId: notification.issueId, openedAt: Date.now()} : null);
    noticeCenter.dismissToast();
    navigate(notificationRoute(notification.type));
  };

  const openRegistration = () => {
    if (safeRoute === 'issues') setIssueRegisterToken(current => current + 1);
    else { setRegisterOnOpen(true); navigate('issues'); }
  };
  const openIssueFromHome = (issueId: number) => {
    if (selectedStoreId === null) return;
    setTargetIssue({storeId: selectedStoreId, issueId, openedAt: Date.now()});
    navigate('issues');
  };
  const openIssueFromCalendar = (issueId: number) => {
    setIssueReturnRoute('calendar');
    openIssueFromHome(issueId);
  };
  const leaveTargetIssue = () => {
    const destination = issueReturnRoute;
    returningToCaller.current = true;
    setIssueReturnRoute(null);
    setTargetIssue(null);
    if (destination) setRoute(destination);
  };
  const changeTab = (nextRoute: AppRoute) => {
    setTargetIssue(null);
    setIssueReturnRoute(null);
    navigate(nextRoute);
  };

  const featureKey = `${selectedStoreId ?? 'none'}:${token}`;
  const assignableStaff: readonly StaffOption[] = member.role === 'OWNER' && !staff.some(person => person.memberId === member.memberId)
    ? [{memberId: member.memberId, name: member.name}, ...staff]
    : staff;
  const brandHeader = (
    <View style={styles.header}>
      <BrandLogo style={styles.logo} />
      <View aria-hidden style={styles.headerDivider} />
      <PressableScale accessibilityLabel="매장 선택" accessibilityRole="button" onPress={() => navigate('stores')} pressedScale={0.95} style={styles.storeSelect}>
        <Text numberOfLines={1} style={styles.headerTitle}>{selectedStore?.name ?? '매장을 선택해 주세요'}</Text>
        <AppIcon color={palette.muted} name="chevron-down-outline" size={15} />
      </PressableScale>
      <PressableScale accessibilityLabel="알림" accessibilityRole="button" onPress={() => navigate('notifications')} pressedScale={0.85} style={styles.headerIcon}>
        <Wiggle active={noticeCenter.unreadCount > 0}>
          <AppIcon color={palette.navy} name="notifications-outline" size={22} />
        </Wiggle>
        {noticeCenter.unreadCount > 0 ? <PopIn from={0.2} style={styles.headerDot}><View /></PopIn> : null}
      </PressableScale>
      <PressableScale accessibilityLabel="내 정보" accessibilityRole="button" onPress={() => navigate('profile')} pressedScale={0.85} style={styles.avatar}>
        <AppIcon color={palette.surface} name="person" size={18} />
      </PressableScale>
    </View>
  );
  const bottomNav = <BottomNav active={safeRoute} onChange={changeTab} onRegister={openRegistration} />;
  const workforce = <WorkforceScreen key={featureKey} token={token} storeId={selectedStoreId ?? 0} memberId={member.memberId} role={member.role} initialTab={safeRoute === 'payroll' ? 'payroll' : 'attendance'} refreshToken={featureRefreshTokens.workforce} onBack={() => navigate('more')} />;
  const page = !hasStores ? (
    <StoreEntryScreen member={member} joinRequests={joinRequests} onRefreshJoinRequests={refreshStoreMembership} onSaveStore={saveStore} onJoinStore={joinStore} onLogout={logout} onDeleteAccount={deleteProfile} />
  ) : (
    <>
      {safeRoute === 'home' ? <HomeScreen issueRefreshToken={featureRefreshTokens.issues} memberId={member.memberId} noticeCount={noticeCenter.notices.length} onMove={navigate} onOpenIssue={openIssueFromHome} onQuickIssue={openRegistration} role={member.role} store={selectedStore} storeId={selectedStoreId} token={token} /> : null}
      {safeRoute === 'issues' && selectedStoreId !== null ? <IssueWorkspace targetIssueId={targetIssue?.storeId === selectedStoreId ? targetIssue.issueId : undefined} key={`${featureKey}:${targetIssue?.issueId ?? 0}:${targetIssue?.openedAt ?? 0}`} token={token} storeId={selectedStoreId} role={member.role} memberId={member.memberId} staff={assignableStaff} initialView={registerOnOpen ? 'register' : undefined} onTabChange={navigate} listHeader={brandHeader} listFooter={bottomNav} onOpenCalendar={() => navigate('calendar')} onOpenAnalytics={() => navigate('analytics')} onOpenChecklists={() => navigate('checklists')} loadShiftsToday={member.role === 'OWNER' ? () => { const today = formatDate(new Date()); return api.getShifts(token, selectedStoreId, today, today); } : undefined} onTargetBack={issueReturnRoute ? leaveTargetIssue : undefined} onViewChange={view => { if (view === 'register') setRegisterOnOpen(false); }} refreshToken={featureRefreshTokens.issues} registerToken={issueRegisterToken} /> : null}
      {safeRoute === 'notices' ? (noticeCenter.composing ? <NoticeCompose key={noticeCenter.editingNotice?.noticeId ?? "create"} error={noticeCenter.composeError} editingNotice={noticeCenter.editingNotice} saving={noticeCenter.savingNotice} onCancel={noticeCenter.closeCompose} onSubmit={input => { void noticeCenter.submitNotice(input); }} /> : noticeCenter.selectedNotice ? <NoticeDetail notice={noticeCenter.selectedNotice} owner={member.role === 'OWNER'} receipts={noticeCenter.receipts} receiptError={noticeCenter.receiptError} photoUri={noticeCenter.selectedPhotoUri} onBack={noticeCenter.closeNotice} deleting={noticeCenter.deletingNotice} onEdit={noticeCenter.openEdit} onDelete={() => { void noticeCenter.deleteNotice(); }} onRemovePhoto={() => { void noticeCenter.deleteNoticePhoto(); }} /> : <NoticeList notices={noticeCenter.notices} owner={member.role === 'OWNER'} photoUris={noticeCenter.photoUris} onCreate={noticeCenter.openCompose} onOpen={notice => { void noticeCenter.openNotice(notice); }} />) : null}
      {safeRoute === 'more' ? <MoreScreen pendingJoinRequestCount={pendingJoinRequestCount} role={member.role} unreadCount={noticeCenter.unreadCount} onNavigate={navigate} /> : null}
      {safeRoute === 'calendar' && selectedStoreId !== null ? <CalendarScreen key={featureKey} token={token} storeId={selectedStoreId} notices={noticeCenter.notices} refreshToken={featureRefreshTokens.issues + featureRefreshTokens.insights} onBack={() => navigate(subScreenReturn)} onOpenIssue={openIssueFromCalendar} onOpenChecklists={() => navigate('checklists')} onOpenNotices={() => navigate('notices')} onOpenAttendance={() => navigate('attendance')} /> : null}
      {safeRoute === 'checklists' && selectedStoreId !== null ? <ChecklistScreen key={featureKey} token={token} storeId={selectedStoreId} role={member.role} memberId={member.memberId} staff={assignableStaff} refreshToken={featureRefreshTokens.insights} onBack={() => navigate(subScreenReturn)} onReportIssue={openRegistration} /> : null}
      {safeRoute === 'attendance' ? workforce : null}
      {safeRoute === 'payroll' && member.role === 'OWNER' ? workforce : null}
      {safeRoute === 'inventory' && selectedStoreId !== null ? <InventoryScreen key={featureKey} token={token} storeId={selectedStoreId} role={member.role} refreshToken={featureRefreshTokens.inventory} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'analytics' && selectedStoreId !== null ? <AnalyticsScreen key={featureKey} token={token} storeId={selectedStoreId} memberId={member.memberId} refreshToken={featureRefreshTokens.insights} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'improvement' && selectedStoreId !== null ? <ImprovementScreen key={featureKey} token={token} storeId={selectedStoreId} memberId={member.memberId} refreshToken={featureRefreshTokens.insights} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'stores' ? <StoreScreen joinRequests={joinRequests} onRefreshJoinRequests={refreshStoreMembership} onLeave={id => { void leaveStore(id); }} onRotateCode={id => { void rotateJoinCode(id); }} onStoreSettings={openStoreNotificationSettings} stores={[...stores]} selectedStoreId={selectedStoreId} memberRole={member.role} onSelect={id => { selectStore(id); navigate('home'); }} onSave={store => { void saveStore(store); }} onDelete={id => { void deleteStore(id); }} onJoin={joinCode => { void joinStore(joinCode); }} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'profile' ? <ProfileScreen member={member} onSave={updateProfile} onDelete={password => { void deleteProfile(password); }} onLogout={logout} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'dashboard' && member.role === 'OWNER' ? <DashboardScreen role={member.role} ownedStoreIds={stores.filter(store => store.owner).map(store => store.id)} dashboard={dashboard} error={dashboardError} loading={!dashboard && !dashboardError} onRetry={() => setDashboardReload(current => current + 1)} onCreateStore={() => navigate('stores')} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'staffDirectory' && member.role === 'OWNER' && selectedStoreId !== null ? <StaffDirectory refreshToken={staffRefreshToken} onJoinRequestsChanged={() => { void refreshPendingJoinRequestCount().catch(() => undefined); }} storeId={selectedStoreId} token={token} onBack={() => navigate('more')} /> : null}
      {safeRoute === 'notifications' ? <NotificationInbox notifications={noticeCenter.notifications} onBack={() => navigate('notices')} onRead={id => { void noticeCenter.markNotificationRead(id); }} onReadAll={() => { void noticeCenter.markAllNotificationsRead(); }} onOpen={openNotification} /> : null}
      {safeRoute === 'notificationSettings' && notificationSettingsStoreId !== null ? <NotificationPreferencesScreen key={`${notificationSettingsStoreId}:${token}`} token={token} storeId={notificationSettingsStoreId} storeName={stores.find(store => store.id === notificationSettingsStoreId)?.name} onBack={() => {
        setNotificationSettingsStoreId(null);
        setRoute(notificationSettingsReturnRoute);
      }} /> : null}
      {noticeCenter.connectionMessage ? <Text accessibilityRole="alert" style={styles.connection}>{noticeCenter.connectionMessage}</Text> : null}
    </>
  );

  // Screens built on MobilePage bring their own back header and scroller, so the brand header
  // and the outer scroller only wrap the top-level screens. Issues puts the header and nav on its
  // list view, so they travel with the list while a detail or registration slides over it.
  const issuesRoute = hasStores && safeRoute === 'issues';
  const ownLayout = hasStores && ownScrollRoutes.includes(safeRoute);
  const showBrandHeader = !hasStores || (!selfHeaderRoutes.includes(safeRoute) && !issuesRoute);
  const showBottomNav = hasStores && !issuesRoute;
  const transitionKind = (previous: string, next: string): TransitionKind => {
    if (next === 'issues' && registerOnOpen) return 'modal';
    if (next === 'issues' && targetIssue) return 'push';
    if (returningToCaller.current) return 'pop';
    const previousRoot = rootRoutes.includes(previous);
    const nextRoot = rootRoutes.includes(next);
    if (previousRoot && !nextRoot) return 'push';
    if (!previousRoot && nextRoot) return 'pop';
    return 'fade';
  };

  return (
    <SafeAreaView style={styles.app}>
      <StatusBar barStyle="dark-content" />
      <ScreenStack kindFor={transitionKind} screenKey={hasStores ? safeRoute : 'entry'}>
        <View style={styles.fill}>
          {showBrandHeader ? brandHeader : null}
          {ownLayout && !loading
            ? <View style={styles.fill}>{page}</View>
            : <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{loading ? <LoadingOverlay /> : page}</ScrollView>}
          {showBottomNav ? bottomNav : null}
        </View>
      </ScreenStack>
      {noticeCenter.toast ? <LiveToast notification={noticeCenter.toast} onDismiss={noticeCenter.dismissToast} onOpen={openNotification} /> : null}
    </SafeAreaView>
  );
}

applyKoreanWordBreak();

export default function App() {
  const [fontsLoaded] = useFonts({
    'NanumSquareNeo-Regular': require('./assets/fonts/NanumSquareNeo-Regular.ttf'),
    'NanumSquareNeo-Bold': require('./assets/fonts/NanumSquareNeo-Bold.ttf'),
    'NanumSquareNeo-ExtraBold': require('./assets/fonts/NanumSquareNeo-ExtraBold.ttf'),
  });
  return (
    <SafeAreaProvider>
      <KeyboardViewport>
        <TouchIndicatorLayer style={styles.touchRoot}>{fontsLoaded ? <AppContent /> : <LoadingOverlay />}</TouchIndicatorLayer>
      </KeyboardViewport>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: {flex: 1, backgroundColor: palette.canvas},
  fill: {flex: 1, minHeight: 0},
  touchRoot: {flex: 1},
  header: {minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.space2, paddingHorizontal: spacing.screen, backgroundColor: palette.canvas},
  logo: {width: 100, height: 28},
  headerDivider: {width: 1, height: 16, backgroundColor: palette.line},
  storeSelect: {flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2},
  headerTitle: {flexShrink: 1, color: palette.text, ...typography.metaStrong},
  headerIcon: {width: 40, height: 44, alignItems: 'center', justifyContent: 'center'},
  headerDot: {position: 'absolute', top: 10, right: 9, width: 7, height: 7, borderRadius: 4, backgroundColor: palette.red},
  avatar: {width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A9C8F2'},
  content: {flexGrow: 1, paddingBottom: spacing.space8},
  connection: {marginHorizontal: spacing.space5, color: palette.danger, ...typography.meta},
});
