import { z } from "zod";
import { createResource } from "./createResource";
import {
  beneficiaryCreateSchema, beneficiarySchema,
  contributionCreateSchema, contributionSchema,
  disbursementCreateSchema, disbursementSchema,
  donorCreateSchema, donorSchema,
  fundCreateSchema,
  fundDetailSchema,
  fundSchema, ledgerEntrySchema,
  managedUserSchema,
  programCreateSchema, programSchema,
  regionCreateSchema, regionSchema,
  tenantCreateSchema, tenantSchema,
  userCreateSchema,
  allocationCreateSchema,
  allocationDetailSchema, allocationSchema,
  branchCreateSchema, branchSchema,
  disbursementDetailSchema
} from "@/lib/schemas";

export const programsApi = createResource({ key: "programs", path: "/programs", schema: programSchema, createSchema: programCreateSchema });
export const regionsApi = createResource({ key: "regions", path: "/regions", schema: regionSchema, createSchema: regionCreateSchema });
export const tenantsApi = createResource({ key: "tenants", path: "/tenants", schema: tenantSchema, createSchema: tenantCreateSchema });

export const donorsApi = createResource({ key: "donors", path: "/donors", schema: donorSchema, createSchema: donorCreateSchema });

// Read-only resources: only useList / useAll / useOne are used. The empty createSchema is a placeholder
// in case createResource requires the field; drop it if the option is optional.
export const usersApi = createResource({ key: "users", path: "/users", schema: managedUserSchema, createSchema: userCreateSchema });

export const contributionsApi = createResource({
  key: "contributions", path: "/contributions", schema: contributionSchema, createSchema: contributionCreateSchema,
});
export const beneficiariesApi = createResource({
  key: "beneficiaries", path: "/beneficiaries", schema: beneficiarySchema, createSchema: beneficiaryCreateSchema,
});
// Read-only: the API has no create/update/delete for the ledger.
export const ledgerApi = createResource({
  key: "ledger", path: "/ledger", schema: ledgerEntrySchema, createSchema: z.object({}),
});
// regionsApi already exists; its list endpoint is now searchable/paged (see app/api/routes/regions.py).

export const disbursementsApi = createResource({
  key: "disbursements", path: "/disbursements",
  schema: disbursementSchema, createSchema: disbursementCreateSchema, detailSchema: disbursementDetailSchema,
});
export const allocationsApi = createResource({
  key: "allocations", path: "/allocations",
  schema: allocationSchema, createSchema: allocationCreateSchema, detailSchema: allocationDetailSchema,
});
export const branchesApi = createResource({
  key: "branches", path: "/branches", schema: branchSchema, createSchema: branchCreateSchema,
});

export const fundsApi = createResource({
  key: "funds", path: "/funds", schema: fundSchema, createSchema: fundCreateSchema, detailSchema: fundDetailSchema,
});