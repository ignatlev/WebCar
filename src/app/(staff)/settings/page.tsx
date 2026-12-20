import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/ui/misc";
import { CompanySettings, LocationsSettings, PasswordSettings, UsersSettings } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireStaff("dashboard:view");
  const isAdmin = can(user.role, "settings:manage");
  const [settings, locations, staff] = await Promise.all([
    db.setting.findMany(),
    db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, include: { _count: { select: { vehicles: true } } } }),
    isAdmin
      ? db.user.findMany({ where: { role: { not: "CUSTOMER" } }, orderBy: [{ role: "asc" }, { name: "asc" }], select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true } })
      : Promise.resolve([]),
  ]);
  const s = Object.fromEntries(settings.map((x) => [x.key, x.value]));

  return (
    <>
      <PageHeader title="Settings" description={isAdmin ? "Company configuration, branches, staff accounts and your password." : "Your account and company information."} />
      <div className="space-y-6">
        <CompanySettings
          canEdit={isAdmin}
          initial={{ companyName: s.companyName ?? "", supportEmail: s.supportEmail ?? "", supportPhone: s.supportPhone ?? "", address: s.address ?? "", defaultPickupHour: s.defaultPickupHour ?? "10" }}
        />
        <LocationsSettings
          canEdit={can(user.role, "locations:write")}
          locations={locations.map((l) => ({ id: l.id, name: l.name, address: `${l.address}, ${l.city} ${l.postcode ?? ""}`.trim(), lat: l.latitude, lng: l.longitude, vehicles: l._count.vehicles }))}
        />
        {isAdmin && <UsersSettings currentUserId={user.id} users={staff.map((u) => ({ ...u, lastLoginAt: u.lastLoginAt?.toISOString() ?? null }))} />}
        <PasswordSettings />
      </div>
    </>
  );
}
