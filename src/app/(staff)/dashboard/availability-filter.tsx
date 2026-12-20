"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { toDateInput } from "@/lib/format";

export function AvailabilityFilter({ locations }: { locations: { id: string; name: string }[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [today] = useState(() => toDateInput(new Date()));
  const [form, setForm] = useState(() => ({
    location: params.get("location") ?? "",
    from: params.get("from") ?? toDateInput(new Date()),
    to: params.get("to") ?? toDateInput(new Date(Date.now() + 86400000)),
    fromTime: params.get("fromTime") ?? "10:00",
    toTime: params.get("toTime") ?? "17:00",
  }));
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (new Date(`${form.to}T${form.toTime}`) <= new Date(`${form.from}T${form.fromTime}`)) {
      setError("Drop-off must be after pickup.");
      return;
    }
    setError(null);
    const q = new URLSearchParams(params.toString());
    Object.entries(form).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)));
    q.set("check", "1");
    router.push(`/dashboard?${q.toString()}#available-cars`, { scroll: false });
  }

  return (
    <form onSubmit={submit} className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-[1.2fr_1fr_1fr_0.8fr_0.8fr_auto] xl:items-end" aria-label="Check vehicle availability">
      <SelectField label="Location" value={form.location} onChange={set("location")} wrapperClassName="col-span-2 sm:col-span-1">
        <option value="">All branches</option>
        {locations.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </SelectField>
      <TextField label="Pick up date" type="date" value={form.from} min={today} onChange={set("from")} />
      <TextField label="Drop off date" type="date" value={form.to} min={form.from} onChange={set("to")} error={error ?? undefined} />
      <TextField label="Pickup time" type="time" value={form.fromTime} onChange={set("fromTime")} />
      <TextField label="Drop off time" type="time" value={form.toTime} onChange={set("toTime")} />
      <Button type="submit" icon={<Search className="h-4 w-4" aria-hidden />} className="col-span-2 sm:col-span-1">
        Check
      </Button>
    </form>
  );
}
