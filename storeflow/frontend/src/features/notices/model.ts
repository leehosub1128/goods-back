import {z} from 'zod';

const dateTimeSchema = z.iso.datetime({local: true, offset: true});

export const noticeResponseSchema = z.object({
  noticeId: z.number().int().positive(),
  storeId: z.number().int().positive(),
  writerId: z.number().int().positive(),
  title: z.string(),
  content: z.string(),
  pinned: z.boolean(),
  hasPhoto: z.boolean(),
  createdAt: dateTimeSchema,
  updatedAt: dateTimeSchema,
  readAt: dateTimeSchema.nullable(),
  readCount: z.number().int().nonnegative().nullable(),
  targetCount: z.number().int().nonnegative().nullable(),
}).readonly();

export const noticeReadSchema = z.object({
  noticeId: z.number().int().positive(),
  readAt: dateTimeSchema,
}).readonly();

export const noticeReceiptSchema = z.object({
  memberId: z.number().int().positive(),
  memberName: z.string(),
  readAt: dateTimeSchema.nullable(),
}).readonly();

export type NoticeResponse = z.output<typeof noticeResponseSchema>;
export type NoticeInput = Pick<NoticeResponse, 'title' | 'content' | 'pinned'>;
