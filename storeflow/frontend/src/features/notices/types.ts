import {z} from 'zod';
import {noticeReceiptSchema} from './model';

export type NoticeReceiptResponse = z.output<typeof noticeReceiptSchema>;
export type {NoticeResponse} from './model';
