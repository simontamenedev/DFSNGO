// Every shape the UI sends or receives. Mirrors the FastAPI pydantic schemas.
import { z } from "zod";

export const ROLES = ["platform_admin", "tenant_admin", "fund_manager", "field_officer", "auditor"] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #1b4d3e");

// The API sends Decimal amounts as strings, so accept both on read.
const amount = z.union([z.string(), z.number()]);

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
  welcome_message: z.string().nullable().optional(),
});
export type Tenant = z.infer<typeof tenantSchema>;

export const tenantCreateSchema = z.object({
  name: z.string().min(2, "Enter the organization name").max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only").max(80),
  default_currency: z.string().length(3, "Use a 3-letter code like ETB"),
  country: z.string().length(2, "Use a 2-letter code like ET").nullish(),
  contact_email: z.string().email("Enter a valid email").nullish(),
});

export const brandingSchema = z.object({
  name: z.string().min(2, "Enter the organization name").max(200),
  welcome_message: z.string().max(280, "Keep it under 280 characters").nullish(),
  primary_color: hex,
  secondary_color: hex,
});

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
  permissions: z.record(z.string(), z.array(z.string())).default({}),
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
export const regionSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  programs_count: z.number().nullish(),
});
export type Region = z.infer<typeof regionSchema>;

export const regionCreateSchema = z
  .object({
    code: z.string().min(2, "Use 2–10 characters").max(10),
    name: z.string().min(2, "Enter the region name").max(120),
    latitude: z.number({ message: "Enter a number" }).min(-90, "−90 to 90").max(90, "−90 to 90").nullish(),
    longitude: z.number({ message: "Enter a number" }).min(-180, "−180 to 180").max(180, "−180 to 180").nullish(),
  })
  .refine((v) => (v.latitude == null) === (v.longitude == null), {
    path: ["longitude"],
    message: "Set both latitude and longitude, or leave both empty",
  });

// ---- programs ----
export const PROGRAM_STATUSES = ["planning", "active", "completed"] as const;
export const programStatusSchema = z.enum(PROGRAM_STATUSES);
export type ProgramStatus = z.infer<typeof programStatusSchema>;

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
  status: programStatusSchema,
  budget_allocated: z.number(),
});
export type Program = z.infer<typeof programSchema>;

export const programCreateSchema = z
  .object({
    tenant_id: z.string().uuid().nullish(), // platform admins pick the owning organization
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

// ---- dashboard ----
const genderBreakdown = z.object({ male: z.number(), female: z.number(), other: z.number(), total: z.number() });
export type GenderBreakdown = z.infer<typeof genderBreakdown>;

export const regionMetricSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  programs: z.number(),
  disbursed: z.number(),
  beneficiaries: genderBreakdown,
});
export type RegionMetric = z.infer<typeof regionMetricSchema>;



// ---- donors ----
export const DONOR_TYPES = ["individual", "organization", "government"] as const; // match the backend enum

export const donorSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  name: z.string(),
  donor_type: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  notes: z.string().nullable(),
  contribution_count: z.number(),
});
export type Donor = z.infer<typeof donorSchema>;

export const donorCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(), // platform admins pick the owning organization
  name: z.string().min(2, "Enter the donor name").max(200),
  donor_type: z.string().nullish(),
  email: z.string().email("Enter a valid email").nullish(),
  phone: z.string().max(40).nullish(),
  notes: z.string().nullish(),
});

// ---- beneficiaries ----
export const beneficiarySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  external_ref: z.string(),
  full_name: z.string(),
  national_id: z.string().nullable(),
  phone: z.string().nullable(),
  region: z.string().nullable(),
  household_size: z.number().nullable(),
  disbursement_count: z.number(),
  sex: z.string().nullable(),
date_of_birth: z.string().nullable(),
});
export type Beneficiary = z.infer<typeof beneficiarySchema>;

export const beneficiaryCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(),
  external_ref: z.string().min(1, "Enter a reference").max(60),
  full_name: z.string().min(2, "Enter the full name").max(200),
  national_id: z.string().max(60).nullish(),
  phone: z.string().max(40).nullish(),
  region: z.string().max(120).nullish(),
  household_size: z.number({ message: "Enter a number" }).int("Whole number").min(1, "At least 1").nullish(),
  bank_account: z.string().max(60).nullish(),
  mobile_money_number: z.string().max(40).nullish(),
  sex: z.string().nullish(),
date_of_birth: z.string().nullish(),
});

// ---- contributions ----
export const contributionSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  donor_id: z.string().uuid(),
  donor_name: z.string(),
  fund_id: z.string().uuid(),
  fund_name: z.string(),
  amount,
  currency: z.string(),
  received_on: z.string(),
  reference: z.string().nullable(),
});
export type Contribution = z.infer<typeof contributionSchema>;

export const contributionCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(),
  donor_id: z.string({ message: "Choose a donor" }).uuid("Choose a donor"),
  fund_id: z.string({ message: "Choose a fund" }).uuid("Choose a fund"),
  amount: z.number({ message: "Enter an amount" }).positive("Must be greater than 0"),
  currency: z.string().length(3, "Use a 3-letter code like ETB"),
  received_on: z.string().min(1, "Choose the date received"),
  reference: z.string().max(120).nullish(),
});

// ---- funds (lookup) ----
export const FUND_TYPES = ["unrestricted", "restricted"] as const; // match the backend FundType values

export const fundSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  name: z.string(),
  code: z.string(),
  fund_type: z.string(),
  currency: z.string(),
  description: z.string().nullable(),
  contribution_count: z.number(),
  created_at: z.string().nullish(),
});
export type Fund = z.infer<typeof fundSchema>;

export const fundDetailSchema = fundSchema.extend({
  updated_at: z.string().nullish(),
  allocation_count: z.number(),
  contributions: z.array(z.object({
    id: z.string().uuid(),
    donor_id: z.string().uuid(),
    donor_name: z.string(),
    amount,
    currency: z.string(),
    received_on: z.string(),
    reference: z.string().nullable(),
  })),
});
export type FundDetail = z.infer<typeof fundDetailSchema>;

export const fundCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(), // platform admins pick the owning organization
  name: z.string().min(2, "Enter the fund name").max(200),
  code: z.string().min(2, "Enter a short code").max(30),
  fund_type: z.string().nullish(),
  currency: z.string().length(3, "Use a 3-letter code like ETB"),
  description: z.string().nullish(),
});

// ---- ledger (read-only) ----
export const LEDGER_ENTRY_TYPES = ["contribution", "allocation", "disbursement", "reversal"] as const; // match backend

export const ledgerEntrySchema = z.object({
  id: z.string().uuid(),
  tenant_name: z.string(),
  entry_type: z.string(),
  amount,
  currency: z.string(),
  fund_name: z.string().nullable(),
  program_name: z.string().nullable(),
  program_code: z.string().nullable(),
  created_at: z.string(),
});
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;

// ---- disbursements ----
export const APPROVAL_STATUSES = ["draft", "pending", "approved", "rejected", "disbursed", "failed"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const disbursementSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  program_id: z.string().uuid(),
  program_name: z.string(),
  program_code: z.string(),
  beneficiary_id: z.string().uuid(),
  beneficiary_name: z.string(),
  beneficiary_ref: z.string().nullable(),
    branch_id: z.string().uuid().nullable(),
  branch_name: z.string().nullable(),
  branch_code: z.string().nullable(),
  amount,
  currency: z.string(),
  method: z.string().nullable(),
  // plain string on read so an unexpected status can't make the whole list fail to parse
  approval_status: z.string(),
  scheduled_for: z.string().nullable(),
  disbursed_at: z.string().nullable(),
  payment_reference: z.string().nullable(),
  failure_reason: z.string().nullable(),
  created_at: z.string(),
});
export type Disbursement = z.infer<typeof disbursementSchema>;

export const disbursementDetailSchema = disbursementSchema.extend({
  updated_at: z.string().nullish(),
  approved_by: z.string().uuid().nullable(),
  approved_by_name: z.string().nullable(),
  approved_at: z.string().nullish(),
  beneficiary_phone: z.string().nullable(),
  ledger_entries: z.array(ledgerEntrySchema), // adjust if ledger_items() returns a different shape
});
export type DisbursementDetail = z.infer<typeof disbursementDetailSchema>;

export const disbursementCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(), // platform admins pick the owning organization
  program_id: z.string({ message: "Choose a program" }).uuid("Choose a program"),
  beneficiary_id: z.string({ message: "Choose a beneficiary" }).uuid("Choose a beneficiary"),
  branch_id: z.string().uuid().nullish(),
  amount: z.number({ message: "Enter an amount" }).positive("Must be greater than 0"),
  currency: z.string().length(3, "Use a 3-letter code like ETB"),
  method: z.string().nullish(),
  scheduled_for: z.string().nullish(),
  payment_reference: z.string().max(120).nullish(),
});
export type DisbursementInput = z.infer<typeof disbursementCreateSchema>;

// ---- users (admin view) ----
export const managedUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  full_name: z.string(),
  role: roleSchema,
  status: z.string(),
  tenant_id: z.string().uuid().nullable(),
  tenant_name: z.string().nullable(),
  region_id: z.string().uuid().nullable(),
  region_name: z.string().nullable(),
  last_login_at: z.string().nullable(),
  created_at: z.string(),
});
export type ManagedUser = z.infer<typeof managedUserSchema>;

export const userCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(),
  email: z.string().email("Enter a valid email"),
  full_name: z.string().min(2, "Enter the full name").max(200),
  role: roleSchema,
  region_id: z.string().uuid().nullish(),
  password: z.string().min(8, "Use at least 8 characters").nullish(), // required on create, unused on edit
  status: z.string().nullish(),                                       // edit only
});

export const passwordChangeSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(8, "Use at least 8 characters").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

  export const branchSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  region_id: z.string().uuid(),
  region_name: z.string(),
  code: z.string(),
  name: z.string(),
  name_am: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  south_lat: z.number().nullable(),
  north_lat: z.number().nullable(),
  west_lon: z.number().nullable(),
  east_lon: z.number().nullable(),
  default_zoom: z.number(),
  area_km2: z.number().nullable(),
  is_active: z.boolean(),
  disbursement_count: z.number(),
  created_at: z.string().nullish(),
});
export type Branch = z.infer<typeof branchSchema>;

export const branchCreateSchema = z
  .object({
    tenant_id: z.string().uuid().nullish(),
    region_id: z.string({ message: "Choose a region" }).uuid("Choose a region"),
    code: z.string().min(2, "Enter a short code").max(30),
    name: z.string().min(2, "Enter the branch name").max(200),
    name_am: z.string().max(200).nullish(),
    address: z.string().max(255).nullish(),
    phone: z.string().max(40).nullish(),
    latitude: z.number({ message: "Enter a number" }).min(-90, "−90 to 90").max(90, "−90 to 90").nullish(),
    longitude: z.number({ message: "Enter a number" }).min(-180, "−180 to 180").max(180, "−180 to 180").nullish(),
    south_lat: z.number().min(-90).max(90).nullish(),
    north_lat: z.number().min(-90).max(90).nullish(),
    west_lon: z.number().min(-180).max(180).nullish(),
    east_lon: z.number().min(-180).max(180).nullish(),
    default_zoom: z.number().int().min(1).max(20).default(14),
    area_km2: z.number().min(0).nullish(),
    is_active: z.boolean().default(true),
    description: z.string().nullish(),
  })
  .refine((v) => (v.latitude == null) === (v.longitude == null), {
    path: ["longitude"],
    message: "Set both latitude and longitude, or leave both empty",
  });

// ---- allocations ----
export const allocationSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  tenant_name: z.string(),
  fund_id: z.string().uuid(),
  fund_name: z.string(),
  program_id: z.string().uuid(),
  program_name: z.string(),
  program_code: z.string(),
  amount,
  approval_status: z.string(),
  approved_by: z.string().uuid().nullish(),
  approved_at: z.string().nullish(),
  created_at: z.string().nullish(),
});
export type Allocation = z.infer<typeof allocationSchema>;

export const allocationDetailSchema = allocationSchema.extend({
  updated_at: z.string().nullish(),
  approved_by_name: z.string().nullable(),
  ledger_entries: z.array(ledgerEntrySchema), // adjust if ledger_items() returns a different shape
});
export type AllocationDetail = z.infer<typeof allocationDetailSchema>;

export const allocationCreateSchema = z.object({
  tenant_id: z.string().uuid().nullish(), // platform admins pick the owning organization
  fund_id: z.string({ message: "Choose a fund" }).uuid("Choose a fund"),
  program_id: z.string({ message: "Choose a program" }).uuid("Choose a program"),
  amount: z.number({ message: "Enter an amount" }).positive("Must be greater than 0"),
});

// lib/schemas.ts: add

const slice = z.object({ label: z.string(), beneficiaries: z.number(), disbursements: z.number(), amount: z.number() });
const branchPoint = z.object({
  id: z.string(), name: z.string(), code: z.string(), region: z.string(),
  latitude: z.number(), longitude: z.number(), is_active: z.boolean(),
  beneficiaries: z.number(), disbursements: z.number(), amount: z.number(),
});
export type BranchPoint = z.infer<typeof branchPoint>;
export const summarySchema = z.object({
  contributions_total: z.number(), allocated_total: z.number(), disbursed_total: z.number(), pending_total: z.number(),
  funds_count: z.number(), programs_count: z.number(), tenants_count: z.number().nullable(),
  beneficiaries_registered: z.number(), beneficiaries_reached: z.number(),
  disbursements_count: z.number(), pending_count: z.number(),
  by_status: z.array(slice), by_region: z.array(slice), by_branch: z.array(slice), by_sex: z.array(slice),
  by_age: z.array(z.object({ label: z.string(), male: z.number(), female: z.number(), unknown: z.number(), amount: z.number() })),
  by_month: z.array(z.object({ month: z.string(), disbursements: z.number(), amount: z.number() })),
  by_program: z.array(z.object({
    id: z.string(), name: z.string(), code: z.string(), region: z.string().nullable(),
    beneficiaries: z.number(), disbursements: z.number(), allocated: z.number(), disbursed: z.number(),
  })),
  branch_points: z.array(branchPoint),
});
export type Summary = z.infer<typeof summarySchema>;



// In the Beneficiary response schema add:
//   sex: z.enum(["male", "female"]).nullable(), date_of_birth: z.string().nullable(), age: z.number().nullable()
// In beneficiaryCreateSchema add:
//   sex: z.enum(["male", "female"]).nullable(), date_of_birth: z.string().nullable()