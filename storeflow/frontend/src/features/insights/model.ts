import {z} from 'zod';
import {issueStatusSchema, issueTypeSchema} from '../issues/model';

const dateSchema = z.iso.date();
const countSchema = z.number().int().nonnegative();
const statusCountSchema = z.object({status: issueStatusSchema, count: countSchema}).readonly();
const typeRatioSchema = z.object({type: issueTypeSchema, count: countSchema, ratio: z.number().min(0).max(1)}).readonly();
const hourCountSchema = z.object({hour: z.number().int().min(0).max(23), count: countSchema}).readonly();
const dateCountSchema = z.object({date: dateSchema, count: countSchema}).readonly();
const itemCountSchema = z.object({inventoryItemId: z.number().int().positive(), name: z.string(), count: countSchema}).readonly();
const storeCountSchema = z.object({storeId: z.number().int().positive(), name: z.string(), count: countSchema}).readonly();
const fourHourWindowSchema = z.object({
  startHour: z.number().int().min(0).max(23), endHour: z.number().int().min(0).max(23), count: countSchema,
}).readonly();
const repeatGroupSchema = z.object({
  type: issueTypeSchema, dimension: z.enum(['LOCATION', 'INVENTORY_ITEM']), key: z.string(), count: countSchema,
}).readonly();

export const analyticsSchema = z.object({
  from: dateSchema, to: dateSchema, previousFrom: dateSchema, previousTo: dateSchema,
  totalCount: countSchema, previousTotalCount: countSchema, totalChange: z.number().int(),
  statusCounts: z.array(statusCountSchema).readonly(), typeRatios: z.array(typeRatioSchema).readonly(),
  hourly: z.array(hourCountSchema).readonly(), daily: z.array(dateCountSchema).readonly(),
  items: z.array(itemCountSchema).readonly(), stores: z.array(storeCountSchema).readonly(),
  topFourHourWindow: fourHourWindowSchema.nullable(), repeats: z.array(repeatGroupSchema).readonly(),
}).readonly();

const recommendationSchema = z.object({code: z.string(), title: z.string(), description: z.string()}).readonly();
export const improvementReportSchema = z.object({
  inputs: z.object({from: dateSchema, to: dateSchema}).readonly(),
  aggregates: z.object({
    totalIssues: countSchema, previousIssues: countSchema,
    lowStockItems: countSchema, pendingRequests: countSchema,
  }).readonly(),
  recommendations: z.array(recommendationSchema).readonly(),
  generatedAt: z.iso.datetime({offset: true}),
}).readonly();

const templateTaskFields = {
  taskId: z.number().int().positive(), title: z.string(), position: z.number().int().nonnegative(),
} as const;
const templateTaskSchema = z.object(templateTaskFields).readonly();
export const checklistTemplateSchema = z.object({
  templateId: z.number().int().positive(), title: z.string(), createdByMemberId: z.number().int().positive(),
  createdAt: z.iso.datetime({offset: true}), tasks: z.array(templateTaskSchema).readonly(),
}).readonly();
const assignedTaskSchema = z.object({...templateTaskFields,
  completedByMemberId: z.number().int().positive().nullable(), completedAt: z.iso.datetime({offset: true}).nullable(),
}).readonly();
export const checklistRepeatSchema = z.enum(['ONCE', 'DAILY']);
export type ChecklistRepeat = z.output<typeof checklistRepeatSchema>;
export const checklistAssignmentSchema = z.object({
  assignmentId: z.number().int().positive(), templateId: z.number().int().positive(), templateTitle: z.string(),
  assigneeMemberId: z.number().int().positive(), assignedByMemberId: z.number().int().positive(),
  assignedAt: z.iso.datetime({offset: true}),
  // Older servers omit these: their checklists are one-off and expose completion only per task.
  repeat: checklistRepeatSchema.default('ONCE'),
  /** For DAILY, only today's completions; history lives in `completions`. */
  tasks: z.array(assignedTaskSchema).readonly(),
  completions: z.array(z.object({
    taskId: z.number().int().positive(), completedByMemberId: z.number().int().positive(),
    completedAt: z.iso.datetime({offset: true}), completedOn: z.iso.date(),
  }).readonly()).readonly().default([]),
}).readonly();

export type Analytics = z.output<typeof analyticsSchema>;
export type ChecklistAssignment = z.output<typeof checklistAssignmentSchema>;
export type ImprovementReport = z.output<typeof improvementReportSchema>;

export function formatAnalyticsChange(change: number): string {
  if (change === 0) return '0';
  return `${change > 0 ? '+' : ''}${change.toLocaleString('ko-KR')}`;
}
