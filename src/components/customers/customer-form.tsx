"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { toDateInput } from "@/lib/format";
import { customerSchema } from "@/lib/validation";

type Initial = {
  firstName: string; lastName: string; email: string; phone: string; address: string; city: string; country: string;
  dateOfBirth: Date | string | null; licenseNumber: string; licenseExpiry: Date | string; licenseCountry: string; status: string; notes: string;
};

export function CustomerForm({ customerId, initial, mode = "staff", endpoint, redirectTo }: { customerId?: string; initial?: Initial; mode?: "staff" | "portal"; endpoint?: string; redirectTo?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    firstName: initial?.firstName ?? "",
    lastName: initial?.lastName ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    address: initial?.address ?? "",
    city: initial?.city ?? "",
    country: initial?.country ?? "Latvia",
    dateOfBirth: initial?.dateOfBirth ? toDateInput(initial.dateOfBirth) : "",
    licenseNumber: initial?.licenseNumber ?? "",
    licenseExpiry: initial?.licenseExpiry ? toDateInput(initial.licenseExpiry) : "",
    licenseCountry: initial?.licenseCountry ?? "Latvia",
    status: initial?.status ?? "ACTIVE",
    notes: initial?.notes ?? "",
  });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = customerSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setFields(errs);
      return;
    }
    setSaving(true);
    const url = endpoint ?? (customerId ? `/api/customers/${customerId}` : "/api/customers");
    const res = await api<{ id: string }>(customerId || endpoint ? "PUT" : "POST", url, form);
    setSaving(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    setFields({});
    toast.success(mode === "portal" ? "Profile saved." : customerId ? "Customer updated." : "Customer created.");
    router.push(redirectTo ?? `/customers/${res.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card>
        <CardHeader title="Personal details" as="h2" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <TextField label="First name" value={form.firstName} onChange={set("firstName")} error={fields.firstName} autoComplete="given-name" required />
          <TextField label="Last name" value={form.lastName} onChange={set("lastName")} error={fields.lastName} autoComplete="family-name" required />
          <TextField label="Email" type="email" value={form.email} onChange={set("email")} error={fields.email} autoComplete="email" required />
          <TextField label="Phone" type="tel" value={form.phone} onChange={set("phone")} error={fields.phone} autoComplete="tel" required />
          <TextField label="Address" value={form.address} onChange={set("address")} error={fields.address} autoComplete="street-address" wrapperClassName="sm:col-span-2" />
          <TextField label="City" value={form.city} onChange={set("city")} error={fields.city} autoComplete="address-level2" />
          <TextField label="Country" value={form.country} onChange={set("country")} error={fields.country} autoComplete="country-name" />
          <TextField label="Date of birth" type="date" value={form.dateOfBirth} onChange={set("dateOfBirth")} error={fields.dateOfBirth} autoComplete="bday" />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Driving licence" as="h2" />
        <CardBody className="grid gap-4 sm:grid-cols-3">
          <TextField label="Licence number" value={form.licenseNumber} onChange={set("licenseNumber")} error={fields.licenseNumber} required className="uppercase" />
          <TextField label="Expiry date" type="date" value={form.licenseExpiry} onChange={set("licenseExpiry")} error={fields.licenseExpiry} required />
          <TextField label="Issuing country" value={form.licenseCountry} onChange={set("licenseCountry")} error={fields.licenseCountry} />
        </CardBody>
      </Card>
      {mode === "staff" && (
        <Card>
          <CardHeader title="Account" as="h2" />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <SelectField label="Status" value={form.status} onChange={set("status")} error={fields.status} hint="Blocked customers cannot make new reservations.">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="BLOCKED">Blocked</option>
            </SelectField>
            <TextAreaField label="Internal notes" value={form.notes} onChange={set("notes")} error={fields.notes} wrapperClassName="sm:col-span-2" rows={3} />
          </CardBody>
        </Card>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {mode === "portal" ? "Save profile" : customerId ? "Save changes" : "Create customer"}
        </Button>
      </div>
    </form>
  );
}
