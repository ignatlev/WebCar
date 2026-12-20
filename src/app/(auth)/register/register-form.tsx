"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { api } from "@/lib/client-api";
import { registerSchema } from "@/lib/validation";

const EMPTY = { firstName: "", lastName: "", email: "", phone: "", licenseNumber: "", licenseExpiry: "", password: "", confirm: "" };

export function RegisterForm({ next }: { next?: string }) {
  const [form, setForm] = useState(EMPTY);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = registerSchema.safeParse(form);
    const errs: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
    if (form.password !== form.confirm) errs.confirm = "Passwords do not match";
    if (Object.keys(errs).length) {
      setFields(errs);
      return;
    }
    setLoading(true);
    const res = await api<{ redirect: string }>("POST", next ? `/api/auth/register?next=${encodeURIComponent(next)}` : "/api/auth/register", form);
    if (res.ok) {
      window.location.assign(res.data.redirect);
      return;
    }
    setLoading(false);
    setError(res.error);
    setFields(res.fields ?? {});
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-4 sm:grid-cols-2" noValidate>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 sm:col-span-2 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </p>
      )}
      <TextField label="First name" autoComplete="given-name" value={form.firstName} onChange={set("firstName")} error={fields.firstName} required />
      <TextField label="Last name" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} error={fields.lastName} required />
      <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={fields.email} required wrapperClassName="sm:col-span-2" />
      <TextField label="Phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} error={fields.phone} required wrapperClassName="sm:col-span-2" />
      <TextField label="Driving licence number" value={form.licenseNumber} onChange={set("licenseNumber")} error={fields.licenseNumber} required />
      <TextField label="Licence expiry" type="date" value={form.licenseExpiry} onChange={set("licenseExpiry")} error={fields.licenseExpiry} required />
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        value={form.password}
        onChange={set("password")}
        error={fields.password}
        hint="At least 10 characters with upper and lower case letters and a number."
        required
        wrapperClassName="sm:col-span-2"
      />
      <TextField label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={fields.confirm} required wrapperClassName="sm:col-span-2" />
      <Button type="submit" size="lg" className="w-full sm:col-span-2" loading={loading}>
        Create account
      </Button>
    </form>
  );
}
