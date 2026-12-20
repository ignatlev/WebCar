"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { api } from "@/lib/client-api";

type DemoAccount = { role: string; email: string; password: string };

export function LoginForm({ demoAccounts = [], next }: { demoAccounts?: DemoAccount[]; next?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await api<{ redirect: string }>("POST", next ? `/api/auth/login?next=${encodeURIComponent(next)}` : "/api/auth/login", { email, password });
    if (res.ok) {
      window.location.assign(res.data.redirect);
      return;
    }
    setLoading(false);
    setError(res.error);
    setFields(res.fields ?? {});
  }

  return (
    <>
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </p>
        )}
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} required />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
          required
        />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Sign in
        </Button>
      </form>

      {demoAccounts.length > 0 && (
      <div className="mt-8 rounded-2xl border border-dashed border-line bg-card p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Demo accounts (test data)</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {demoAccounts.map((d) => (
            <button
              key={d.role}
              type="button"
              onClick={() => {
                setEmail(d.email);
                setPassword(d.password);
              }}
              className="rounded-xl border border-line px-3 py-2 text-left text-sm hover:border-primary hover:bg-primary-soft"
            >
              <span className="block font-semibold">{d.role}</span>
              <span className="block truncate text-xs text-muted">{d.email}</span>
            </button>
          ))}
        </div>
      </div>
      )}
    </>
  );
}
