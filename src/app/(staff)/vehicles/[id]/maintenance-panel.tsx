"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Wrench } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, tableClass as t } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatDate, formatMoney, toDateInput } from "@/lib/format";

type Record_ = { id: string; type: string; description: string; cost: number; odometerKm: number | null; status: string; serviceDate: string };

export function MaintenancePanel({ vehicleId, records, canWrite, canDelete }: { vehicleId: string; records: Record_[]; canWrite: boolean; canDelete: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const empty = { type: "", description: "", cost: "", odometerKm: "", status: "SCHEDULED", serviceDate: toDateInput(new Date()) };
  const [form, setForm] = useState(empty);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await api("POST", `/api/vehicles/${vehicleId}/maintenance`, {
      ...form,
      cost: Math.round(Number(form.cost || 0) * 100),
      odometerKm: form.odometerKm ? Number(form.odometerKm) : null,
    });
    setSaving(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    toast.success("Maintenance record added.");
    setOpen(false);
    setForm(empty);
    setFields({});
    router.refresh();
  }

  async function setStatus(id: string, status: string) {
    const res = await api("PATCH", `/api/maintenance/${id}`, { status });
    if (res.ok) {
      toast.success("Maintenance status updated.");
      router.refresh();
    } else toast.error(res.error);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this maintenance record?")) return;
    const res = await api("DELETE", `/api/maintenance/${id}`);
    if (res.ok) {
      toast.success("Record deleted.");
      router.refresh();
    } else toast.error(res.error);
  }

  return (
    <Card className="mt-6">
      <CardHeader
        title="Maintenance history"
        description="Services, repairs and inspections"
        action={canWrite && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Log maintenance</Button>}
      />
      {records.length === 0 ? (
        <EmptyState icon={<Wrench className="h-6 w-6" />} title="No maintenance recorded" />
      ) : (
        <div className={`${t.wrap} mt-3`}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col" className={t.th}>Date</th>
                <th scope="col" className={t.th}>Type</th>
                <th scope="col" className={t.th}>Notes</th>
                <th scope="col" className={`${t.th} text-right`}>Cost</th>
                <th scope="col" className={t.th}>Status</th>
                {(canWrite || canDelete) && <th scope="col" className={t.th}><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {records.map((m) => (
                <tr key={m.id} className={t.tr}>
                  <td className={t.td}>{formatDate(m.serviceDate)}</td>
                  <td className={`${t.td} font-medium`}>{m.type}</td>
                  <td className={`${t.td} max-w-xs text-muted`}>{m.description || "—"}</td>
                  <td className={`${t.td} text-right`}>{formatMoney(m.cost)}</td>
                  <td className={t.td}>
                    {canWrite ? (
                      <select aria-label={`Status of ${m.type}`} value={m.status} onChange={(e) => setStatus(m.id, e.target.value)} className="rounded-lg border border-line bg-card px-2 py-1 text-xs">
                        <option value="SCHEDULED">Scheduled</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                    ) : (
                      <StatusBadge status={m.status} />
                    )}
                  </td>
                  {(canWrite || canDelete) && (
                    <td className={t.td}>
                      {canDelete && (
                        <button type="button" onClick={() => remove(m.id)} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${m.type} record`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="h-4" />
      <Modal open={open} onClose={() => setOpen(false)} title="Log maintenance" description="Record a service, repair or inspection for this vehicle.">
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
          <TextField label="Type" placeholder="e.g. Annual service" value={form.type} onChange={set("type")} error={fields.type} required wrapperClassName="sm:col-span-2" />
          <TextField label="Date" type="date" value={form.serviceDate} onChange={set("serviceDate")} error={fields.serviceDate} required />
          <SelectField label="Status" value={form.status} onChange={set("status")}>
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
          </SelectField>
          <TextField label="Cost (€)" type="number" min={0} step="0.01" value={form.cost} onChange={set("cost")} error={fields.cost} />
          <TextField label="Odometer (km)" type="number" min={0} value={form.odometerKm} onChange={set("odometerKm")} error={fields.odometerKm} />
          <TextAreaField label="Notes" value={form.description} onChange={set("description")} wrapperClassName="sm:col-span-2" rows={3} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save record
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
