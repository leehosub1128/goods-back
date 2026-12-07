import React from 'react';
import {AppRegistry, type RootTag} from 'react-native';
import {FixedFourTabBar} from '../../../components/PdfLayout';
import {InsightsScreen} from '../InsightsScreen';

const analytics = {
  from: '2026-07-27', to: '2026-08-02', previousFrom: '2026-07-20', previousTo: '2026-07-26',
  totalCount: 12, previousTotalCount: 9, totalChange: 3,
  statusCounts: [
    {status: 'OPEN', count: 3}, {status: 'IN_PROGRESS', count: 4},
    {status: 'RESOLVED', count: 3}, {status: 'CLOSED', count: 2},
  ],
  typeRatios: [
    {type: 'FAILURE', count: 7, ratio: 7 / 12},
    {type: 'INSPECTION', count: 5, ratio: 5 / 12},
  ],
  hourly: [{hour: 0, count: 1}, {hour: 4, count: 2}, {hour: 8, count: 3}, {hour: 12, count: 2}, {hour: 16, count: 2}, {hour: 20, count: 2}],
  daily: [{date: '2026-08-01', count: 5}, {date: '2026-08-02', count: 7}],
  items: [], stores: [], topFourHourWindow: {startHour: 12, endHour: 16, count: 8},
  repeats: [{type: 'FAILURE', dimension: 'LOCATION', key: '주방', count: 3}],
} as const;

const report = {
  inputs: {from: analytics.from, to: analytics.to},
  aggregates: {totalIssues: 12, previousIssues: 9, lowStockItems: 1, pendingRequests: 2},
  recommendations: [
    {code: 'REPEAT_ISSUE', title: '반복 이슈 점검', description: '주방 고장 원인과 점검 주기를 확인하세요.'},
    {code: 'CONCENTRATED_TIME', title: '집중 시간대 점검', description: '12시~16시 현장 운영을 점검하세요.'},
    {code: 'LOW_STOCK', title: '재고 보충 점검', description: '재주문 기준 이하 품목을 보충하세요.'},
  ],
  generatedAt: '2026-08-03T01:00:00Z',
} as const;

const assignment = {
  assignmentId: 8, templateId: 4, templateTitle: '운영 개선', assigneeMemberId: 3,
  assignedByMemberId: 3, assignedAt: '2026-08-03T01:00:00Z', repeat: 'ONCE', completions: [],
  tasks: [{taskId: 7, title: '점검', position: 0, completedByMemberId: null, completedAt: null}],
} as const;

const api = {
  getIssueAnalytics: async () => analytics,
  getImprovementRecommendations: async () => report,
  createChecklistTemplate: async (_token: string, _storeId: number, input: {readonly title: string; readonly tasks: readonly string[]}) => ({
    templateId: 4, title: input.title, createdByMemberId: 3,
    createdAt: '2026-08-03T01:00:00Z', tasks: [{taskId: 7, title: input.tasks[0] ?? '', position: 0}],
  }),
  assignChecklist: async () => assignment,
  completeChecklistTask: async () => ({...assignment, tasks: [{...assignment.tasks[0], completedByMemberId: 3, completedAt: '2026-08-03T01:01:00Z'}]}),
  downloadImprovementCsv: async () => ({kind: 'downloaded', filename: 'report.csv'} as const),
};

const root = document.getElementById('root');
if (!root) throw new Error('Showcase root was not found.');
const search = new URLSearchParams(window.location.search);
if (search.has('large')) document.body.className = 'large';
const view = search.get('page') === 'improvement' ? 'improvement' : 'analytics';

AppRegistry.registerComponent('Task20Insights', () => () => (
  <InsightsScreen
    api={api}
    memberId={3}
    onBack={() => undefined}
    storeId={2}
    tabBar={<FixedFourTabBar activeKey="more" onChange={() => undefined} />}
    today="2026-08-02"
    token="visual-evidence"
    view={view}
  />
));
AppRegistry.runApplication('Task20Insights', {initialProps: {}, rootTag: root as unknown as RootTag});
