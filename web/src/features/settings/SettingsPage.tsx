"use client";
import { useState } from "react";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Detail";
import AccountTab from "./AccountTab";
import UsersTab from "./UsersTab";
import RolesTab from "./RolesTab";
import PermissionsTab from "./PermissionsTab";
import BrandingTab from "./BrandingTable";


type Tab = "account" | "branding" | "users" | "roles" | "permissions";

export default function SettingsPage() {
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("account");
  const [permUser, setPermUser] = useState<string | null>(null);
  if (!me) return null;

  const tabs = [
    { id: "account", label: "Account" },
    ...(me.role === "tenant_admin" ? [{ id: "branding", label: "Branding & theme" }] : []),
    ...(can(me, "users", "view") ? [{ id: "users", label: "Users" }, { id: "roles", label: "Roles" }] : []),
    ...(can(me, "users", "update") ? [{ id: "permissions", label: "Permissions" }] : []),
  ] as { id: Tab; label: string }[];

  const managePermissions = (userId: string) => { setPermUser(userId); setTab("permissions"); };

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account, your organization and who can do what" />
      <div className="mb-6"><Tabs<Tab> active={tab} onChange={setTab} tabs={tabs} /></div>

      {tab === "account" && <AccountTab me={me} />}
      {tab === "branding" && <BrandingTab />}
      {tab === "users" && <UsersTab onManagePermissions={managePermissions} />}
      {tab === "roles" && <RolesTab />}
      {tab === "permissions" && <PermissionsTab userId={permUser} onSelect={setPermUser} />}
    </>
  );
}