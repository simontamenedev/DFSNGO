// Every shape the UI sends or receives. Mirrors the FastAPI pydantic schemas.
import { z } from "zod";

export const ROLES = ["platform_admin", "tenant_admin", "fund_manager", "field_officer", "auditor"] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #1b4d3e");

// ---- tenants & branding ----
export const tenantSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  default_currency: z.string(),
  country: z.string().nullable(),
  contact_email: z.string().nullable(),
  primary_color: hex,
  secondary_color: hex,
  logo_url: z.string().nullable(),
});
export type Tenant = z.infer<typeof tenantSchema>;

export const tenantCreateSchema = z.object({
  name: z.string().min(2, "Enter the organization name").max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only").max(80),
  default_currency: z.string().length(3, "Use a 3-letter code like ETB"),
  country: z.string().length(2, "Use a 2-letter code like ET").nullish(),
  contact_email: z.string().email("Enter a valid email").nullish(),
});

export const brandingSchema = z.object({ primary_color: hex, secondary_color: hex });

// ---- auth ----
export const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  full_name: z.string(),
  role: roleSchema,
  tenant_id: z.string().uuid().nullable(),
  region_id: z.string().uuid().nullable(),
  region_name: z.string().nullable(),
  tenant: tenantSchema.nullable(),
});
export type User = z.infer<typeof userSchema>;

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const tokenSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
  user: userSchema,
});

// ---- regions ----
export const regionSchema = z.object({ id: z.string().uuid(), code: z.string(), name: z.string() });
export type Region = z.infer<typeof regionSchema>;
export const regionCreateSchema = z.object({ code: z.string().min(2).max(10), name: z.string().min(2).max(120) });

// ---- programs ----
export const programSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  name: z.string(),
  code: z.string(),
  region_id: z.string().uuid().nullable(),
  region_name: z.string().nullable(),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  description: z.string().nullable(),
});
export type Program = z.infer<typeof programSchema>;

export const programCreateSchema = z
  .object({
    tenant_id: z.string().uuid().nullish(), // platform admins pick it; the API resolves it for everyone else
    name: z.string().min(2, "Enter a program name").max(200),
    code: z.string().min(2, "Enter a short code").max(30),
    region_id: z.string().uuid().nullish(),
    start_date: z.string().nullish(),
    end_date: z.string().nullish(),
    description: z.string().nullish(),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    path: ["end_date"],
    message: "End date must be on or after the start date",
  });

// ---- program detail (GET /programs/{id}) ----
// Nested field names follow ProgramAllocationItem / ProgramDisbursementItem; adjust if /docs shows different names.
const nested = {
  id: z.string(),
  amount: z.coerce.number().nullish(),
  currency: z.string().nullish(),
  status: z.string().nullish(),
  created_at: z.string().nullish(),
};

export const programDetailSchema = programSchema.extend({
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  allocation_count: z.number().default(0),
  disbursement_count: z.number().default(0),
  allocations: z.array(z.object({ ...nested, fund_name: z.string().nullish() })).default([]),
  disbursements: z.array(z.object({ ...nested, beneficiary_name: z.string().nullish() })).default([]),
});
export type ProgramDetail = z.infer<typeof programDetailSchema>;

// ---- dashboard ----
export const summarySchema = z.object({
  contributions_total: z.number(),
  allocated_total: z.number(),
  disbursed_total: z.number(),
  funds_count: z.number(),
  programs_count: z.number(),
  tenants_count: z.number().nullable(),
  programs_by_region: z.array(z.object({ region: z.string(), programs: z.number() })),
});



const nullableStr = z.string().nullable();
const uuidOrNull = z.string().uuid().nullable();

export const donorCreateSchema = z.object({
  tenant_id: uuidOrNull,
  name: z.string().min(1, "Required"),
  donor_type: nullableStr,
  email: z.string().email("Invalid email").nullable(),
  phone: nullableStr,
  notes: nullableStr,
});

export const beneficiaryCreateSchema = z.object({
  tenant_id: uuidOrNull,
  external_ref: z.string().min(1, "Required"),
  full_name: z.string().min(1, "Required"),
  national_id: nullableStr,
  phone: nullableStr,
  region: nullableStr,
  household_size: z.number().int().positive().nullable(),
  bank_account: nullableStr,
  mobile_money_number: nullableStr,
});

export const contributionCreateSchema = z.object({
  tenant_id: uuidOrNull,
  donor_id: z.string().uuid("Choose a donor"),
  fund_id: z.string().uuid("Choose a fund"),
  amount: z.number().positive("Must be greater than 0"),
  currency: z.string().length(3, "3-letter code"),
  received_on: z.string().min(1, "Required"),
  reference: nullableStr,
});

export type Donor = { id: string; tenant_id: string; tenant_name: string; name: string; donor_type: string | null;
  email: string | null; phone: string | null; notes: string | null; contribution_count: number };
export type Beneficiary = { id: string; tenant_id: string; tenant_name: string; external_ref: string; full_name: string;
  national_id: string | null; phone: string | null; region: string | null; household_size: number | null;
  disbursement_count: number };
export type Contribution = { id: string; tenant_id: string; tenant_name: string; donor_id: string; donor_name: string;
  fund_id: string; fund_name: string; amount: string | number; currency: string; received_on: string; reference: string | null };
export type LedgerEntry = { id: string; tenant_name: string; entry_type: string; amount: string | number; currency: string;
  fund_name: string | null; program_name: string | null; program_code: string | null; created_at: string };