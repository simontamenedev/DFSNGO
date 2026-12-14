import { z } from "zod";
import { createResource } from "./createResource";
import {
  beneficiaryCreateSchema, beneficiarySchema,
  contributionCreateSchema, contributionSchema,
  donorCreateSchema, donorSchema,
  fundSchema, ledgerEntrySchema,
  managedUserSchema,
  programCreateSchema, programSchema,
  regionCreateSchema, regionSchema,
  tenantCreateSchema, tenantSchema,
  userCreateSchema,
} from "@/lib/schemas";

export const programsApi = createResource({ key: "programs", path: "/programs", schema: programSchema, createSchema: programCreateSchema });
export const regionsApi = createResource({ key: "regions", path: "/regions", schema: regionSchema, createSchema: regionCreateSchema });
export const tenantsApi = createResource({ key: "tenants", path: "/tenants", schema: tenantSchema, createSchema: tenantCreateSchema });


export const donorsApi = createResource({ key: "donors", path: "/donors", schema: donorSchema, createSchema: donorCreateSchema });

// Read-only resources: only useList / useAll / useOne are used. The empty createSchema is a placeholder
// in case createResource requires the field; drop it if the option is optional.
export const fundsApi = createResource({ key: "funds", path: "/funds", schema: fundSchema, createSchema: z.object({}) });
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