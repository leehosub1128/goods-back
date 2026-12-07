import {File, Paths} from 'expo-file-system';
import {Platform} from 'react-native';
import {z} from 'zod';
import {
  issueCategorySchema,
  issueCommentSchema,
  issuePresetSchema,
  issueResponseSchema,
  issueTimelineSchema,
  type CreateIssue,
  type IssueCategoryInput,
  type IssueImage,
  type IssuePresetInput,
  type IssueStatus,
  type IssueType,
  type UpdateIssue,
} from '../features/issues/model';
import {authenticatedRawRequest, authenticatedRequest} from './core';

type IssueFilters = {
  readonly status?: IssueStatus;
  readonly type?: IssueType;
  readonly categoryId?: number;
  readonly query?: string;
};

async function createIssueBody(input: CreateIssue): Promise<FormData> {
  const body = new FormData();
  const {images = [], ...request} = input;
  if (Platform.OS === 'web') {
    body.append('issue', new Blob([JSON.stringify(request)], {type: 'application/json'}));
    for (const image of images) {
      const source = await (await fetch(image.uri)).blob();
      body.append('files', new Blob([source], {type: image.mimeType}), image.name);
    }
  } else {
    const issueFile = new File(Paths.cache, `${Date.now()}-issue.json`);
    issueFile.write(JSON.stringify(request));
    body.append('issue', {uri: issueFile.uri, name: 'issue.json', type: 'application/json'} as unknown as Blob);
    for (const image of images) {
      const local = new File(Paths.cache, `${Date.now()}-${image.name}`);
      new File(image.uri).copy(local);
      body.append('files', {uri: local.uri, name: image.name, type: image.mimeType} as unknown as Blob);
    }
  }
  return body;
}

async function createAttachmentsBody(images: readonly IssueImage[]): Promise<FormData> {
  const body = new FormData();
  if (Platform.OS === 'web') {
    for (const image of images) {
      const source = await (await fetch(image.uri)).blob();
      body.append('files', new Blob([source], {type: image.mimeType}), image.name);
    }
  } else {
    for (const image of images) {
      const local = new File(Paths.cache, `${Date.now()}-${image.name}`);
      new File(image.uri).copy(local);
      body.append('files', {uri: local.uri, name: image.name, type: image.mimeType} as unknown as Blob);
    }
  }
  return body;
}

function issuePath(storeId: number, suffix = ''): string {
  return `stores/${storeId}/issues${suffix}`;
}

export const issuesApi = {
  getIssueRecords(token: string, storeId: number, filters: IssueFilters = {}) {
    const searchParams = new URLSearchParams();
    if (filters.status) searchParams.set('status', filters.status);
    if (filters.type) searchParams.set('type', filters.type);
    if (filters.categoryId) searchParams.set('categoryId', String(filters.categoryId));
    if (filters.query) searchParams.set('query', filters.query);
    return authenticatedRequest(issuePath(storeId), z.array(issueResponseSchema), {
      token, options: {searchParams},
    });
  },
  getIssue(token: string, storeId: number, issueId: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}`), issueResponseSchema, {token});
  },
  async createIssue(token: string, storeId: number, input: CreateIssue) {
    return authenticatedRequest(issuePath(storeId), issueResponseSchema, {
      token, options: {method: 'post', body: await createIssueBody(input)},
    });
  },
  updateIssue(token: string, storeId: number, issueId: number, input: UpdateIssue) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}`), issueResponseSchema, {
      token, options: {method: 'put', json: input},
    });
  },
  async addIssueAttachments(token: string, storeId: number, issueId: number, images: readonly IssueImage[]) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/attachments`), issueResponseSchema, {
      token, options: {method: 'post', body: await createAttachmentsBody(images)},
    });
  },
  assignIssue(token: string, storeId: number, issueId: number, assigneeId: number, version: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/assignee`), issueResponseSchema, {
      token, options: {method: 'put', json: {assigneeId, version}},
    });
  },
  transitionIssue(token: string, storeId: number, issueId: number, input: {readonly status: IssueStatus; readonly processingResult?: string; readonly version: number}) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/status`), issueResponseSchema, {
      token, options: {method: 'put', json: input},
    });
  },
  archiveIssue(token: string, storeId: number, issueId: number, version: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/archive`), issueResponseSchema, {
      token, options: {method: 'put', json: {version}},
    });
  },
  setIssueUrgent(token: string, storeId: number, issueId: number, urgent: boolean, version: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/urgent`), issueResponseSchema, {
      token, options: {method: 'put', json: {urgent, version}},
    });
  },
  linkInventoryItem(token: string, storeId: number, issueId: number, inventoryItemId: number | null, version: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/inventory-item`), issueResponseSchema, {
      token, options: {method: 'put', json: {inventoryItemId, version}},
    });
  },
  linkCategory(token: string, storeId: number, issueId: number, categoryId: number | null, version: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/category`), issueResponseSchema, {
      token, options: {method: 'put', json: {categoryId, version}},
    });
  },
  addIssueComment(token: string, storeId: number, issueId: number, content: string) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/comments`), issueCommentSchema, {
      token, options: {method: 'post', json: {content}},
    });
  },
  getIssueTimeline(token: string, storeId: number, issueId: number) {
    return authenticatedRequest(issuePath(storeId, `/${issueId}/timeline`), z.array(issueTimelineSchema), {token});
  },
  downloadIssueAttachment(token: string, storeId: number, issueId: number, attachmentId: number) {
    return authenticatedRawRequest(issuePath(storeId, `/${issueId}/attachments/${attachmentId}`), {token});
  },
  async deleteIssueAttachment(token: string, storeId: number, issueId: number, attachmentId: number) {
    await authenticatedRequest(issuePath(storeId, `/${issueId}/attachments/${attachmentId}`), z.null(), {
      token, options: {method: 'delete'},
    });
  },
  getIssuePresets(token: string, storeId: number) {
    return authenticatedRequest(issuePath(storeId, '/presets'), z.array(issuePresetSchema), {token});
  },
  createIssuePreset(token: string, storeId: number, input: IssuePresetInput) {
    return authenticatedRequest(issuePath(storeId, '/presets'), issuePresetSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  updateIssuePreset(token: string, storeId: number, presetId: number, input: IssuePresetInput) {
    return authenticatedRequest(issuePath(storeId, `/presets/${presetId}`), issuePresetSchema, {
      token, options: {method: 'put', json: input},
    });
  },
  async deleteIssuePreset(token: string, storeId: number, presetId: number) {
    await authenticatedRequest(issuePath(storeId, `/presets/${presetId}`), z.null(), {
      token, options: {method: 'delete'},
    });
  },
  getIssueCategories(token: string, storeId: number) {
    return authenticatedRequest(issuePath(storeId, '/categories'), z.array(issueCategorySchema), {token});
  },
  createIssueCategory(token: string, storeId: number, input: IssueCategoryInput) {
    return authenticatedRequest(issuePath(storeId, '/categories'), issueCategorySchema, {
      token, options: {method: 'post', json: input},
    });
  },
  updateIssueCategory(token: string, storeId: number, categoryId: number, input: IssueCategoryInput) {
    return authenticatedRequest(issuePath(storeId, `/categories/${categoryId}`), issueCategorySchema, {
      token, options: {method: 'put', json: input},
    });
  },
  async deleteIssueCategory(token: string, storeId: number, categoryId: number) {
    await authenticatedRequest(issuePath(storeId, `/categories/${categoryId}`), z.null(), {
      token, options: {method: 'delete'},
    });
  },
  async deleteIssue(token: string, storeId: number, issueId: number) {
    await authenticatedRequest(issuePath(storeId, `/${issueId}`), z.null(), {
      token, options: {method: 'delete'},
    });
  },
} as const;
