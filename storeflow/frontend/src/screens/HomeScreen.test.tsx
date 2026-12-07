import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {issuesApi} from '../api/issuesApi';
import type {IssueResponse, IssueStatus} from '../features/issues/model';
import {HomeScreen} from './HomeScreen';

vi.mock('react-native', () => ({
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  View: 'View',
}));

vi.mock('../api/issuesApi', () => ({issuesApi: {getIssueRecords: vi.fn()}}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function render(refreshToken: number): Promise<ReactTestRenderer> {
  let screen: ReactTestRenderer | undefined;
  await act(async () => {
    screen = create(<HomeScreen issueRefreshToken={refreshToken} noticeCount={4} onMove={() => undefined} onQuickIssue={() => undefined} memberId={1} role="OWNER" store={{id: 1, name: 'One', address: 'One street', phone: '010-0000-0001', businessType: 'Cafe', joinCode: 'ONE111', owner: true}} storeId={1} token="token-one" />);
  });
  await flush();
  if (!screen) throw new Error('Renderer was not created.');
  return screen;
}

function issue(issueId: number, status: IssueStatus): IssueResponse {
  return {
    issueId,
    storeId: 1,
    reporterId: 1,
    assigneeId: null,
    assigneeName: null,
    inventoryItemId: null,
    inventoryItemName: null,
    categoryId: null,
    categoryName: null,
    title: 'Issue',
    content: 'Issue content',
    issueType: 'OTHER',
    location: null,
    status,
    priority: 'NORMAL',
    processingResult: null,
    resolvedAt: null,
    closedAt: null,
    version: 0,
    attachments: [],
    createdAt: '2026-08-03T10:00:00+09:00',
    updatedAt: '2026-08-03T10:00:00+09:00',
  };
}

describe('HomeScreen operational KPIs', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('reloads API-backed open and completed issue KPIs when the issue refresh token changes', async () => {
    // Given: the selected store initially has one open and one completed issue.
    vi.mocked(issuesApi.getIssueRecords)
      .mockResolvedValueOnce([
        issue(1, 'OPEN'),
        issue(2, 'RESOLVED'),
      ])
      .mockResolvedValueOnce([
        issue(1, 'OPEN'),
        issue(2, 'IN_PROGRESS'),
        {...issue(3, 'CLOSED'), closedAt: new Date().toISOString()},
      ]);
    const screen = await render(0);

    // When: the central issue refresh token advances.
    await act(async () => {
      screen.update(<HomeScreen issueRefreshToken={1} noticeCount={4} onMove={() => undefined} onQuickIssue={() => undefined} memberId={1} role="OWNER" store={{id: 1, name: 'One', address: 'One street', phone: '010-0000-0001', businessType: 'Cafe', joinCode: 'ONE111', owner: true}} storeId={1} token="token-one" />);
    });
    await flush();

    // Then: visible KPIs come from two API loads rather than a static store status.
    expect(vi.mocked(issuesApi.getIssueRecords)).toHaveBeenCalledTimes(2);
    expect(screen.root.find(node => node.props.accessibilityLabel === 'home-progress-issue-count').findAllByType(Text).map(node => node.children.join(''))).toContain('1');
    expect(screen.root.find(node => node.props.accessibilityLabel === 'home-completed-issue-count').findAllByType(Text).map(node => node.children.join(''))).toContain('1');
    screen.unmount();
  });

  it('shows the assignee name in the issue preview when an owner views an assigned issue', async () => {
    vi.mocked(issuesApi.getIssueRecords).mockResolvedValue([
      {...issue(1, 'OPEN'), assigneeId: 5, assigneeName: '김직원'},
    ]);
    const screen = await render(0);

    const previewTexts = screen.root.findAllByType(Text).map(node => node.children.join(''));
    expect(previewTexts).toContain('담당 김직원');
    screen.unmount();
  });
});
