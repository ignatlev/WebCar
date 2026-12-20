"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgePercent, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatDate, formatMoney, toDateInput } from "@/lib/format";

type Deal = {
  id: string; name: string; code: string; description: string; discountType: "PERCENTAGE" | "FIXED"; value: number; minDays: number;
  startsAt: string; endsAt: string; usageLimit: number | null; usageCount: number; isActive: boolean; totalDiscount: number; state: string;
};

const EMPTY = { name: "", code: "", description: "", discountType: "PERCENTAGE", value: "10", minDays: "1", startsAt: toDateInput(new Date()), endsAt: toDateInput(new Date(Date.now() + 30 * 86400000)), usageLimit: "", isActive: true };

export function DealsManager({ deals, canWrite }: { deals: Deal[]; canWrite: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<Deal | null | "new">(null);
  const [form, setForm] = useState(EMPTY);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function open(d: Deal | "new") {
    setFields({});
    setEditing(d);
    setForm(
      d === "new"
        ? EMPTY
        : { name: d.name, code: d.code, description: d.description, discountType: d.discountType, value: d.discountType === "FIXED" ? (d.value / 100).toFixed(2) : String(d.value), minDays: String(d.minDays), startsAt: toDateInput(d.startsAt), endsAt: toDateInput(d.endsAt), usageLimit: d.usageLimit === null ? "" : String(d.usageLimit), isActive: d.isActive },
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      value: form.discountType === "FIXED" ? Math.round(Number(form.value) * 100) : Number(form.value),
      startsAt: new Date(`${form.startsAt}T00:00`).toISOString(),
      endsAt: new Date(`${form.endsAt}T23:59:59`).toISOString(),
      usageLimit: form.usageLimit === "" ? null : Number(form.usageLimit),
    };
    const res = editing === "new" ? await api("POST", "/api/deals", payload) : await api("PUT", `/api/deals/${(editing as Deal).id}`, payload);
    setSaving(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    toast.success(editing === "new" ? "Promo code created." : "Promo code updated.");
    setEditing(null);
    router.refresh();
  }

  async function toggle(d: Deal) {
    const res = await api("PATCH", `/api/deals/${d.id}`, { isActive: !d.isActive });
    if (res.ok) {
      toast.success(`${d.code} ${d.isActive ? "paused" : "activated"}.`);
      router.refresh();
    } else toast.error(res.error);
  }

  async function remove(d: Deal) {
    if (!window.confirm(`Delete promo code ${d.code}? This cannot be undone.`)) return;
    const res = await api("DELETE", `/api/deals/${d.id}`);
    if (res.ok) {
      toast.success("Promo code deleted.");
      router.refresh();
    } else toast.error(res.error);
  }

  return (
    <>
      {canWrite && (
        <div className="mb-4 flex justify-end">
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => open("new")}>
            New promo code
          </Button>
        </div>
      )}
      {deals.length === 0 ? (
        <Card>
          <EmptyState icon={<BadgePercent className="h-6 w-6" />} title="No deals yet" description="Create a promo code to offer discounts." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {deals.map((d) => (
            <Card key={d.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-lg font-bold text-primary">{d.code}</p>
                  <h2 className="truncate font-semibold">{d.name}</h2>
                </div>
                <StatusBadge status={d.state} />
              </div>
              <p className="mt-3 text-3xl font-bold">
                {d.discountType === "PERCENTAGE" ? `${d.value}%` : formatMoney(d.value)}
                <span className="ml-1 text-sm font-medium text-muted">off</span>
              </p>
              {d.description && <p className="mt-2 text-sm text-muted">{d.description}</p>}
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted">Valid</dt>
                  <dd className="font-medium">
                    {formatDate(d.startsAt, { year: "2-digit" })} – {formatDate(d.endsAt, { year: "2-digit" })}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Minimum</dt>
                  <dd className="font-medium">{d.minDays} day{d.minDays > 1 ? "s" : ""}</dd>
                </div>
                <div>
                  <dt className="text-muted">Used</dt>
                  <dd className="font-medium">
                    {d.usageCount}
                    {d.usageLimit !== null ? ` / ${d.usageLimit}` : " (no limit)"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Discount given</dt>
                  <dd className="font-medium">{formatMoney(d.totalDiscount)}</dd>
                </div>
              </dl>
              {d.usageLimit !== null && (
                <div className="mt-3 h-1.5 rounded-full bg-card-muted" aria-hidden>
                  <div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.min(100, (d.usageCount / d.usageLimit) * 100)}%` }} />
                </div>
              )}
              {canWrite && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  <Button size="sm" variant="secondary" onClick={() => toggle(d)}>
                    {d.isActive ? "Pause" : "Activate"}
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} onClick={() => open(d)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => remove(d)} aria-label={`Delete ${d.code}`}>
                    Delete
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New promo code" : "Edit promo code"}>
        <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <TextField label="Campaign name" value={form.name} onChange={set("name")} error={fields.name} required />
          <TextField label="Code" value={form.code} onChange={set("code")} error={fields.code} required className="uppercase" />
          <SelectField label="Discount type" value={form.discountType} onChange={set("discountType")}>
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed amount (€)</option>
          </SelectField>
          <TextField label={form.discountType === "PERCENTAGE" ? "Percent off" : "Amount off (€)"} type="number" min={1} step={form.discountType === "FIXED" ? "0.01" : "1"} value={form.value} onChange={set("value")} error={fields.value} required />
          <TextField label="Starts" type="date" value={form.startsAt} onChange={set("startsAt")} error={fields.startsAt} required />
          <TextField label="Expires" type="date" value={form.endsAt} onChange={set("endsAt")} error={fields.endsAt} required />
          <TextField label="Minimum rental days" type="number" min={1} value={form.minDays} onChange={set("minDays")} error={fields.minDays} />
          <TextField label="Usage limit" type="number" min={1} value={form.usageLimit} onChange={set("usageLimit")} error={fields.usageLimit} hint="Leave empty for unlimited" />
          <TextAreaField label="Description" value={form.description} onChange={set("description")} wrapperClassName="sm:col-span-2" rows={2} />
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="h-4 w-4 accent-[var(--wc-primary)]" />
            Active
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
