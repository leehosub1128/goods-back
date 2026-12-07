import {z} from 'zod';
import {authenticatedRequest} from './core';
import {issueStatusSchema, issueTypeSchema} from '../features/issues/model';

export const draftSchema = z.object({title: z.string().max(120), issueType: issueTypeSchema,
  priority: z.enum(['NORMAL', 'HIGH']), questions: z.array(z.string().max(120)).max(2)});
export type AssistanceDraft = z.infer<typeof draftSchema>;
const sourceSchema = z.object({issueId: z.number().int().positive(), title: z.string(), content: z.string(),
  issueType: issueTypeSchema, status: issueStatusSchema, priority: z.string(), assigneeId: z.number().nullable(),
  assigneeName: z.string().nullable(), processingResult: z.string().nullable(), createdAt: z.string()});
export const proposalSchema = z.object({proposalId: z.number().int().positive(), title: z.string(), task: z.string(),
  issueIds: z.array(z.number().int().positive()).min(3), count: z.number().int().min(3), templateId: z.number().nullable()});
export type InspectionProposal = z.infer<typeof proposalSchema>;
const result = <T extends z.ZodType>(data: T) => z.object({mode: z.enum(['AI', 'ORIGINAL']), message: z.string(), data});
const draftResult = result(draftSchema.nullable());
export type DraftResult = z.infer<typeof draftResult>;
const handoverResult = result(z.object({totalOpen: z.number(), urgent: z.number(), unassigned: z.number(),
  truncated: z.boolean(), sources: z.array(sourceSchema), notes: z.array(z.object({issueId: z.number(), note: z.string()}))}));
export type HandoverResult = z.infer<typeof handoverResult>;
const reviewResult = result(z.object({from: z.string(), to: z.string(), truncated: z.boolean(),
  sources: z.array(sourceSchema), proposals: z.array(proposalSchema)}));
export type ReviewResult = z.infer<typeof reviewResult>;
const path = (storeId: number, suffix: string) => `stores/${storeId}/assistance/${suffix}`;
export const assistanceApi = {
  draft: (token: string, storeId: number, content: string) => authenticatedRequest(path(storeId, 'draft'), draftResult,
    {token, options: {method: 'post', json: {content}, timeout: 70000}}),
  handover: (token: string, storeId: number) => authenticatedRequest(path(storeId, 'handover'), handoverResult,
    {token, options: {method: 'post', timeout: 70000}}),
  review: (token: string, storeId: number) => authenticatedRequest(path(storeId, 'review'), reviewResult,
    {token, options: {method: 'post', timeout: 70000}}),
  saved: (token: string, storeId: number) => authenticatedRequest(path(storeId, 'proposals'), z.array(proposalSchema), {token}),
  approve: (token: string, storeId: number, id: number) => authenticatedRequest(path(storeId, `proposals/${id}/approve`), proposalSchema,
    {token, options: {method: 'post'}}),
};
