import type { User } from "@/lib/schemas";
import { themeFor } from "@/lib/theme";
import Sidebar from "./Sidebar";

/** Applies the tenant's colours (or the platform theme when there is no tenant) as CSS variables to this subtree. */
export default function BrandedShell({ me, children }: { me: User; children: React.ReactNode }) {
  return (
    <div style={themeFor(me.tenant)} className="grid min-h-screen bg-[var(--page)] md:grid-cols-[288px_1fr]">
      <Sidebar me={me} />
      <main className="min-w-0 p-6 md:p-10">{children}</main>
    </div>
  );
}