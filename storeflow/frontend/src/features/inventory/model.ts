import {z} from 'zod';
import {formatKrw} from '../workforce/model';

const dateTimeSchema = z.iso.datetime({local: true, offset: true});

export const inventoryItemSchema = z.object({
  inventoryItemId: z.number().int().positive(), storeId: z.number().int().positive(),
  name: z.string(), currentQuantity: z.number().int().nonnegative(),
  targetQuantity: z.number().int().nonnegative(), reorderPoint: z.number().int().nonnegative(),
  recommendedOrderQuantity: z.number().int().nonnegative(), hasPhoto: z.boolean(),
  version: z.number().int().nonnegative(),
  createdAt: dateTimeSchema, updatedAt: dateTimeSchema,
  categoryId: z.number().int().positive().nullable(), categoryName: z.string().nullable(),
  lastReceivedDate: z.iso.date().nullable().optional().transform(value => value ?? null),
  expirationDate: z.iso.date().nullable().optional().transform(value => value ?? null),
}).readonly();

export const inventoryAdjustmentSchema = z.object({
  inventoryAdjustmentId: z.number().int().positive(), inventoryItemId: z.number().int().positive(),
  actorMemberId: z.number().int().positive(), actorName: z.string(), previousQuantity: z.number().int().nonnegative(),
  quantityDelta: z.number().int(), resultingQuantity: z.number().int().nonnegative(),
  reason: z.string(), createdAt: dateTimeSchema,
}).readonly();

export const inventoryCategorySchema = z.object({
  categoryId: z.number().int().positive(), name: z.string(),
}).readonly();

export const receiptInventoryCandidateSchema = z.object({
  name: z.string(),
  quantity: z.number().int().positive(),
  receivedDate: z.iso.date().nullable(),
  expirationDate: z.iso.date().nullable(),
  rawLine: z.string(),
  confidence: z.number().min(0).max(1),
}).readonly();

export const receiptParseResultSchema = z.object({
  recognizedText: z.string().optional().default(''),
  candidates: z.array(receiptInventoryCandidateSchema),
}).readonly();

export type InventoryCategory = z.output<typeof inventoryCategorySchema>;
export type InventoryCategoryInput = Omit<InventoryCategory, 'categoryId'>;

export type InventoryItem = z.output<typeof inventoryItemSchema>;
export type ReceiptInventoryCandidate = z.output<typeof receiptInventoryCandidateSchema>;
export type ReceiptParseResult = z.output<typeof receiptParseResultSchema>;

export function formatReorder(item: InventoryItem): string {
  return item.recommendedOrderQuantity === 0
    ? '발주 불필요'
    : `${item.recommendedOrderQuantity.toLocaleString('ko-KR')}개 발주 권장`;
}

export function formatInventoryValue(quantity: number, unitPriceKrw: number): string {
  return formatKrw(quantity * unitPriceKrw);
}
