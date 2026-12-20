"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { tableClass as t } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatDateTime } from "@/lib/format";

function useForm<T extends Record<string, string>>(initial: T) {
  const [form, setForm] = useState(initial);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof T) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return { form, setForm, fields, setFields, saving, setSaving, set };
}

export function CompanySettings({ initial, canEdit }: { initial: Record<string, string>; canEdit: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const f = useForm(initial);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    f.setSaving(true);
    const res = await api("PUT", "/api/settings", f.form);
    f.setSaving(false);
    if (!res.ok) {
      f.setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    f.setFields({});
    toast.success("Company settings saved.");
    router.refresh();
  }
  return (
    <Card>
      <CardHeader title="Company" description={canEdit ? "Shown on the public website and customer communications." : "Only administrators can change these details."} />
      <CardBody>
        <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <fieldset disabled={!canEdit} className="contents">
            <TextField label="Company name" value={f.form.companyName} onChange={f.set("companyName")} error={f.fields.companyName} />
            <TextField label="Support email" type="email" value={f.form.supportEmail} onChange={f.set("supportEmail")} error={f.fields.supportEmail} />
            <TextField label="Support phone" value={f.form.supportPhone} onChange={f.set("supportPhone")} error={f.fields.supportPhone} />
            <TextField label="Default pickup hour (0–23)" type="number" min={0} max={23} value={f.form.defaultPickupHour} onChange={f.set("defaultPickupHour")} error={f.fields.defaultPickupHour} />
            <TextField label="Head office address" value={f.form.address} onChange={f.set("address")} error={f.fields.address} wrapperClassName="sm:col-span-2" />
          </fieldset>
          {canEdit && (
            <div className="sm:col-span-2">
              <Button type="submit" loading={f.saving}>
                Save company settings
              </Button>
            </div>
          )}
        </form>
      </CardBody>
    </Card>
  );
}

type Loc = { id: string; name: string; address: string; lat: number; lng: number; vehicles: number };

export function LocationsSettings({ locations, canEdit }: { locations: Loc[]; canEdit: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const f = useForm({ name: "", address: "", city: "", postcode: "", phone: "" });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    f.setSaving(true);
    const res = await api<{ geocodedLabel: string }>("POST", "/api/locations", f.form);
    f.setSaving(false);
    if (!res.ok) {
      f.setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    toast.success(`Branch added. Located on the map as: ${res.data.geocodedLabel}`);
    setOpen(false);
    f.setForm({ name: "", address: "", city: "", postcode: "", phone: "" });
    router.refresh();
  }

  async function close(l: Loc) {
    if (!window.confirm(`Close the ${l.name} branch? It will no longer be offered for bookings.`)) return;
    const res = await api("DELETE", `/api/locations/${l.id}`);
    if (res.ok) {
      toast.success("Branch closed.");
      router.refresh();
    } else toast.error(res.error);
  }

  return (
    <Card>
      <CardHeader
        title="Branches"
        description="Pickup and return locations. New addresses are geocoded with OpenStreetMap Nominatim through the WebCar API."
        action={canEdit && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Add branch</Button>}
      />
      <div className={`${t.wrap} mt-3`}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col" className={t.th}>Branch</th>
              <th scope="col" className={t.th}>Address</th>
              <th scope="col" className={t.th}>Coordinates</th>
              <th scope="col" className={`${t.th} text-right`}>Vehicles</th>
              {canEdit && <th scope="col" className={t.th}><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {locations.map((l) => (
              <tr key={l.id} className={t.tr}>
                <td className={`${t.td} font-medium`}>
                  <MapPin className="mr-1 inline h-4 w-4 text-primary" aria-hidden />
                  {l.name}
                </td>
                <td className={t.td}>{l.address}</td>
                <td className={`${t.td} font-mono text-xs text-muted`}>
                  {l.lat.toFixed(4)}, {l.lng.toFixed(4)}
                </td>
                <td className={`${t.td} text-right`}>{l.vehicles}</td>
                {canEdit && (
                  <td className={t.td}>
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => close(l)}>
                      Close
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="h-4" />
      <Modal open={open} onClose={() => setOpen(false)} title="Add branch" description="The address is looked up on OpenStreetMap to place the branch on the map.">
        <form onSubmit={add} noValidate className="grid gap-4 sm:grid-cols-2">
          <TextField label="Branch name" value={f.form.name} onChange={f.set("name")} error={f.fields.name} required wrapperClassName="sm:col-span-2" />
          <TextField label="Street address" value={f.form.address} onChange={f.set("address")} error={f.fields.address} required wrapperClassName="sm:col-span-2" placeholder="e.g. 1 Station Approach" />
          <TextField label="City" value={f.form.city} onChange={f.set("city")} error={f.fields.city} required />
          <TextField label="Postal code" placeholder="LV-1050" value={f.form.postcode} onChange={f.set("postcode")} error={f.fields.postcode} />
          <TextField label="Phone" value={f.form.phone} onChange={f.set("phone")} error={f.fields.phone} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={f.saving}>
              Find on map &amp; save
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

type StaffUser = { id: string; name: string; email: string; role: string; isActive: boolean; lastLoginAt: string | null };

export function UsersSettings({ users, currentUserId }: { users: StaffUser[]; currentUserId: string }) {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const f = useForm({ name: "", email: "", role: "EMPLOYEE", password: "" });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    f.setSaving(true);
    const res = await api("POST", "/api/users", f.form);
    f.setSaving(false);
    if (!res.ok) {
      f.setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    toast.success("Staff account created.");
    setOpen(false);
    f.setForm({ name: "", email: "", role: "EMPLOYEE", password: "" });
    router.refresh();
  }

  async function update(id: string, body: { role?: string; isActive?: boolean }) {
    const res = await api("PATCH", `/api/users/${id}`, body);
    if (res.ok) {
      toast.success("User updated. Their sessions were signed out.");
      router.refresh();
    } else toast.error(res.error);
  }

  return (
    <Card>
      <CardHeader title="Staff accounts" description="Role-based access: Administrator, Manager and Employee." action={<Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Add staff member</Button>} />
      <div className={`${t.wrap} mt-3`}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col" className={t.th}>Name</th>
              <th scope="col" className={t.th}>Role</th>
              <th scope="col" className={t.th}>Last sign-in</th>
              <th scope="col" className={t.th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={t.tr}>
                <td className={t.td}>
                  <span className="block font-medium">
                    {u.name} {u.id === currentUserId && <Badge tone="purple">You</Badge>}
                  </span>
                  <span className="text-xs text-muted">{u.email}</span>
                </td>
                <td className={t.td}>
                  <select aria-label={`Role of ${u.name}`} disabled={u.id === currentUserId} value={u.role} onChange={(e) => update(u.id, { role: e.target.value })} className="rounded-lg border border-line bg-card px-2 py-1 text-sm disabled:opacity-60">
                    <option value="ADMIN">Administrator</option>
                    <option value="MANAGER">Manager</option>
                    <option value="EMPLOYEE">Employee</option>
                  </select>
                </td>
                <td className={t.td}>{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</td>
                <td className={t.td}>
                  {u.id === currentUserId ? (
                    <Badge tone="green">Active</Badge>
                  ) : (
                    <Button size="sm" variant={u.isActive ? "ghost" : "secondary"} onClick={() => update(u.id, { isActive: !u.isActive })}>
                      {u.isActive ? "Deactivate" : "Reactivate"}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="h-4" />
      <Modal open={open} onClose={() => setOpen(false)} title="Add staff member">
        <form onSubmit={create} noValidate className="grid gap-4">
          <TextField label="Full name" value={f.form.name} onChange={f.set("name")} error={f.fields.name} required />
          <TextField label="Email" type="email" value={f.form.email} onChange={f.set("email")} error={f.fields.email} required />
          <SelectField label="Role" value={f.form.role} onChange={f.set("role")}>
            <option value="EMPLOYEE">Employee</option>
            <option value="MANAGER">Manager</option>
            <option value="ADMIN">Administrator</option>
          </SelectField>
          <TextField label="Temporary password" type="password" autoComplete="new-password" value={f.form.password} onChange={f.set("password")} error={f.fields.password} hint="At least 10 characters with upper and lower case letters and a number." required />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={f.saving}>
              Create account
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

export function PasswordSettings() {
  const toast = useToast();
  const f = useForm({ currentPassword: "", newPassword: "", confirm: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.form.newPassword !== f.form.confirm) {
      f.setFields({ confirm: "Passwords do not match" });
      return;
    }
    f.setSaving(true);
    const res = await api("POST", "/api/account/password", { currentPassword: f.form.currentPassword, newPassword: f.form.newPassword });
    f.setSaving(false);
    if (!res.ok) {
      f.setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    f.setFields({});
    f.setForm({ currentPassword: "", newPassword: "", confirm: "" });
    toast.success("Password changed. Other devices have been signed out.");
  }
  return (
    <Card>
      <CardHeader title="Change password" description="Changing your password signs out all your other sessions." />
      <CardBody>
        <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-3">
          <TextField label="Current password" type="password" autoComplete="current-password" value={f.form.currentPassword} onChange={f.set("currentPassword")} error={f.fields.currentPassword} />
          <TextField label="New password" type="password" autoComplete="new-password" value={f.form.newPassword} onChange={f.set("newPassword")} error={f.fields.newPassword} />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" value={f.form.confirm} onChange={f.set("confirm")} error={f.fields.confirm} />
          <div className="sm:col-span-3">
            <Button type="submit" loading={f.saving}>
              Update password
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
