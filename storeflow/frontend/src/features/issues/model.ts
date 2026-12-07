import {z} from 'zod';

export const issueTypeSchema = z.enum([
  'OUT_OF_STOCK',
  'FAILURE',
  'DAMAGE',
  'INSPECTION',
  'QUALITY',
  'OTHER',
]);
export const issueStatusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);
export const issueHistoryActionSchema = z.enum([
  'CREATED',
  'UPDATED',
  'ATTACHMENTS_ADDED',
  'ASSIGNED',
  'STATUS_CHANGED',
  'COMMENTED',
  'ATTACHMENT_DELETED',
]);
const localDateTimeSchema = z.iso.datetime({local: true, offset: true});

export const issueAttachmentSchema = z.object({
  attachmentId: z.number().int().positive(),
  originalName: z.string(),
  contentType: z.string(),
  size: z.number().int().nonnegative(),
  createdAt: localDateTimeSchema,
}).readonly();

export const issueResponseSchema = z.object({
  issueId: z.number().int().positive(),
  storeId: z.number().int().positive(),
  reporterId: z.number().int().positive(),
  assigneeId: z.number().int().positive().nullable(),
  assigneeName: z.string().nullable(),
  inventoryItemId: z.number().int().positive().nullable(),
  inventoryItemName: z.string().nullable(),
  categoryId: z.number().int().positive().nullable(),
  categoryName: z.string().nullable(),
  title: z.string(),
  content: z.string(),
  issueType: issueTypeSchema,
  location: z.string().nullable(),
  status: issueStatusSchema,
  priority: z.string(),
  processingResult: z.string().nullable(),
  resolvedAt: localDateTimeSchema.nullable(),
  closedAt: localDateTimeSchema.nullable(),
  version: z.number().int().nonnegative(),
  attachments: z.array(issueAttachmentSchema).readonly(),
  createdAt: localDateTimeSchema,
  updatedAt: localDateTimeSchema,
}).readonly();

export const issueCommentSchema = z.object({
  commentId: z.number().int().positive(),
  actorId: z.number().int().positive(),
  actorName: z.string(),
  content: z.string(),
  createdAt: localDateTimeSchema,
}).readonly();

export const issueTimelineSchema = z.object({
  historyId: z.number().int().positive(),
  action: issueHistoryActionSchema,
  actorId: z.number().int().positive(),
  actorName: z.string(),
  fromStatus: issueStatusSchema.nullable(),
  toStatus: issueStatusSchema.nullable(),
  detail: z.string().nullable(),
  createdAt: localDateTimeSchema,
}).readonly();

export const issuePresetSchema = z.object({
  presetId: z.number().int().positive(),
  name: z.string(),
  title: z.string(),
  content: z.string(),
  issueType: issueTypeSchema,
  location: z.string().nullable(),
}).readonly();

export const issueCategorySchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string(),
}).readonly();

export type IssueType = z.output<typeof issueTypeSchema>;
export type IssueStatus = z.output<typeof issueStatusSchema>;
export type IssueResponse = z.output<typeof issueResponseSchema>;
export type IssuePreset = z.output<typeof issuePresetSchema>;
export type IssueCategory = z.output<typeof issueCategorySchema>;

export type IssueImage = {
  readonly uri: string;
  readonly name: string;
  readonly mimeType: string;
};

export type CreateIssue = {
  readonly title: string;
  readonly content: string;
  readonly issueType: IssueType;
  readonly location?: string;
  readonly priority?: string;
  readonly inventoryItemId?: number;
  readonly images?: readonly IssueImage[];
};

export type UpdateIssue = {
  readonly title: string;
  readonly content: string;
  readonly issueType: IssueType;
  readonly location?: string;
  readonly priority?: string;
  readonly version: number;
};

export type IssuePresetInput = Omit<IssuePreset, 'presetId'>;
export type IssueCategoryInput = Omit<IssueCategory, 'categoryId'>;

export function formatIssueStatus(status: IssueStatus): string {
  switch (status) {
    case 'OPEN': return '접수';
    case 'IN_PROGRESS': return '처리 중';
    case 'RESOLVED': return '해결';
    case 'CLOSED': return '종료';
    default: return assertNever(status);
  }
}

function assertNever(value: never): never {
  throw new TypeError(`Unexpected issue status: ${String(value)}`);
}
