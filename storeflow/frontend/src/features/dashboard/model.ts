import {z} from 'zod';
import {analyticsSchema, improvementReportSchema} from '../insights/model';

export const dashboardTotalsSchema = z.object({
  unresolvedIssues: z.number().int().nonnegative(), staleIssues: z.number().int().nonnegative(),
  lowStockItems: z.number().int().nonnegative(), recommendedOrderQuantity: z.number().int().nonnegative(),
  pendingRequests: z.number().int().nonnegative(), approvedMinutes: z.number().int().nonnegative(),
  estimatedPreTaxKrw: z.number().int().nonnegative(),
}).readonly();

const storeSummarySchema = z.object({
  storeId: z.number().int().positive(), storeName: z.string(), totals: dashboardTotalsSchema,
  analytics: analyticsSchema, improvement: improvementReportSchema,
}).readonly();

export const dashboardSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), overall: dashboardTotalsSchema,
  stores: z.array(storeSummarySchema).readonly(),
}).readonly();

export type Dashboard = z.output<typeof dashboardSchema>;
