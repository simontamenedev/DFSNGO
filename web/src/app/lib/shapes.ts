import { z } from "zod";

/** Envelope returned by every searchable list endpoint. */
export const pageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), total: z.number(), page: z.number(), page_size: z.number(), pages: z.number() });

export type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number };

/** Decimals arrive as strings; coerce so formatting and sums work. */
export const moneyTotalSchema = z.object({
  currency: z.string().nullable(),
  approval_status: z.string().nullable(),
  count: z.number(),
  total: z.coerce.number(),
});
export type MoneyTotal = z.infer<typeof moneyTotalSchema>;

export const historyItemSchema = z.object({
  id: z.string(),
  action: z.string(),
  user_name: z.string().nullable(),
  created_at: z.string(),
  old_values: z.record(z.string(), z.unknown()).nullable(),
  new_values: z.record(z.string(), z.unknown()).nullable(),
});
export type HistoryItem = z.infer<typeof historyItemSchema>;