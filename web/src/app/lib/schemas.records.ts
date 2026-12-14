// Zod shapes for contributions, beneficiaries and the ledger.
// In lib/schemas.ts add:   export * from "./schemas.records";
// so `import type { Contribution } from "@/lib/schemas"` works like `Donor` does.
import { z } from "zod";
import { moneyTotalSchema } from "./shapes";

const money = z.coerce.number();
const opt = z.string().nullable().optional();

// ---- ledger ----
export const ledgerItemSchema = z.object({
  id: z.string(), entry_type: z.string(), amount: money, currency: z.string(),
  reverses_id: z.string().nullable(), created_at: z.string(),
});

export const ledgerEntrySchema = z.object({
  id: z.string(), tenant_id: z.string(), tenant_name: z.string(),
  entry_type: z.string(), amount: money, currency: z.string(),
  fund_id: z.string().nullable(), fund_name: z.string().nullable(),
  program_id: z.string().nullable(), program_name: z.string().nullable(), program_code: z.string().nullable(),
  contribution_id: z.string().nullable(), allocation_id: z.string().nullable(), disbursement_id: z.string().nullable(),
  reverses_id: z.string().nullable(), created_at: z.string(),
});
export const ledgerDetailSchema = ledgerEntrySchema.extend({
  reverses: ledgerItemSchema.nullable(),
  reversed_by: z.array(ledgerItemSchema),
});
export const ledgerSummaryRowSchema = z.object({
  entry_type: z.string(), currency: z.string(), count: z.number(), total: money,
});
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export type LedgerDetail = z.infer<typeof ledgerDetailSchema>;
export type LedgerSummaryRow = z.infer<typeof ledgerSummaryRowSchema>;

// ---- contributions ----
export const contributionSchema = z.object({
  id: z.string(), tenant_id: z.string(), tenant_name: z.string(),
  donor_id: z.string(), donor_name: z.string(), fund_id: z.string(), fund_name: z.string(),
  amount: money, currency: z.string(), received_on: z.string(),
  reference: z.string().nullable(), created_at: z.string(),
});
export const contributionDetailSchema = contributionSchema.extend({
  updated_at: z.string().nullable().optional(),
  ledger_entries: z.array(ledgerItemSchema),
});
export const contributionCreateSchema = z.object({
  tenant_id: opt,
  donor_id: z.string().min(1, "Choose a donor"),
  fund_id: z.string().min(1, "Choose a fund"),
  amount: z.coerce.number({ message: "Enter an amount" }).positive("Must be greater than 0"),
  currency: z.string().length(3, "Use a 3-letter code"),
  received_on: z.string().min(1, "Choose a date"),
  reference: opt,
});
export type Contribution = z.infer<typeof contributionSchema>;
export type ContributionDetail = z.infer<typeof contributionDetailSchema>;

// ---- beneficiaries ----
export const beneficiarySchema = z.object({
  id: z.string(), tenant_id: z.string(), tenant_name: z.string(),
  external_ref: z.string(), full_name: z.string(),
  phone: z.string().nullable(), region: z.string().nullable(), household_size: z.number().nullable(),
  disbursement_count: z.number(), created_at: z.string(),
});
export const beneficiaryDetailSchema = beneficiarySchema.extend({
  updated_at: z.string().nullable().optional(),
  national_id: z.string().nullable(), bank_account: z.string().nullable(), mobile_money_number: z.string().nullable(),
  totals: z.array(moneyTotalSchema),
  disbursements: z.array(z.object({
    id: z.string(), program_id: z.string(), program_name: z.string(), amount: money, currency: z.string(),
    method: z.string(), approval_status: z.string(), scheduled_for: z.string().nullable(), disbursed_at: z.string().nullable(),
  })),
});
export const beneficiaryCreateSchema = z.object({
  tenant_id: opt,
  external_ref: z.string().min(1, "Required").max(60),
  full_name: z.string().min(1, "Required").max(200),
  national_id: opt, phone: opt, region: opt,
  household_size: z.number().int().min(1, "At least 1").nullable().optional(),
  bank_account: opt, mobile_money_number: opt,
});
export type Beneficiary = z.infer<typeof beneficiarySchema>;
export type BeneficiaryDetail = z.infer<typeof beneficiaryDetailSchema>;