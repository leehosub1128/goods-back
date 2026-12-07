import {z} from 'zod';
import {File, Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {Platform} from 'react-native';
import {
  analyticsSchema,
  checklistAssignmentSchema,
  checklistTemplateSchema,
  improvementReportSchema,
} from '../features/insights/model';
import type {ChecklistRepeat} from '../features/insights/model';
import {authenticatedRawRequest, authenticatedRequest} from './core';

type DateRange = {readonly from: string; readonly to: string};
type CsvResult =
  | {readonly kind: 'downloaded'; readonly filename: string}
  | {readonly kind: 'shared'; readonly uri: string};

export class LocalShareUnavailableError extends Error {
  readonly name = 'LocalShareUnavailableError';
  constructor(readonly platform: string) {
    super(`Local file sharing is unavailable on ${platform}.`);
  }
}

const path = (storeId: number, suffix: string) => `stores/${storeId}${suffix}`;
const rangeParams = (range: DateRange) => ({from: range.from, to: range.to});

export async function shareLocalCsv(uri: string): Promise<void> {
  if (Platform.OS === 'web' || !await Sharing.isAvailableAsync()) {
    throw new LocalShareUnavailableError(Platform.OS);
  }
  await Sharing.shareAsync(uri, {mimeType: 'text/csv', UTI: 'public.comma-separated-values-text'});
}

export const insightsApi = {
  getIssueAnalytics(token: string, storeId: number, range: DateRange) {
    return authenticatedRequest(path(storeId, '/analytics/issues'), analyticsSchema, {
      token, options: {searchParams: rangeParams(range)},
    });
  },
  getImprovementRecommendations(token: string, storeId: number, range: DateRange) {
    return authenticatedRequest(path(storeId, '/improvements/recommendations'), improvementReportSchema, {
      token, options: {searchParams: rangeParams(range)},
    });
  },
  getChecklistAssignments(token: string, storeId: number) {
    return authenticatedRequest(path(storeId, '/improvements/checklists/assignments'), z.array(checklistAssignmentSchema).readonly(), {token});
  },
  createChecklistTemplate(token: string, storeId: number, input: {readonly title: string; readonly tasks: readonly string[]}) {
    return authenticatedRequest(path(storeId, '/improvements/checklists/templates'), checklistTemplateSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  assignChecklist(token: string, storeId: number, templateId: number, assigneeMemberId: number, repeat?: ChecklistRepeat) {
    return authenticatedRequest(path(storeId, `/improvements/checklists/templates/${templateId}/assignments`), checklistAssignmentSchema, {
      token, options: {method: 'post', json: repeat ? {assigneeMemberId, repeat} : {assigneeMemberId}},
    });
  },
  completeChecklistTask(token: string, storeId: number, assignmentId: number, taskId: number) {
    return authenticatedRequest(path(storeId, `/improvements/checklists/assignments/${assignmentId}/tasks/${taskId}/complete`), checklistAssignmentSchema, {
      token, options: {method: 'patch'},
    });
  },
  async downloadImprovementCsv(token: string, storeId: number, range: DateRange): Promise<CsvResult> {
    const filename = `improvement-report-${range.from}-${range.to}.csv`;
    const response = await authenticatedRawRequest(path(storeId, '/improvements/report.csv'), {
      token, options: {searchParams: rangeParams(range)},
    });
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      return {kind: 'downloaded', filename};
    }
    const file = new File(Paths.cache, filename);
    file.write(await response.text());
    await shareLocalCsv(file.uri);
    return {kind: 'shared', uri: file.uri};
  },
} as const;
