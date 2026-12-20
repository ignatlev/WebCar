"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { toDateInput } from "@/lib/format";

export function HeroSearch({ locations, initial }: { locations: { id: string; name: string }[]; initial?: { location?: string; from?: string; to?: string } }) {
  const router = useRouter();
  const [today] = useState(() => toDateInput(new Date()));
  const [form, setForm] = useState(() => ({
    location: initial?.location ?? "",
    from: initial?.from ?? toDateInput(new Date(Date.now() + 86400000)),
    to: initial?.to ?? toDateInput(new Date(Date.now() + 4 * 86400000)),
  }));
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (form.to <= form.from) {
          setError("Return must be after pickup");
          return;
        }
        setError(undefined);
        const q = new URLSearchParams({ from: form.from, to: form.to });
        if (form.location) q.set("location", form.location);
        router.push(`/cars?${q.toString()}`);
      }}
      className="grid gap-3 rounded-3xl border border-line bg-card p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_auto] lg:items-end"
      aria-label="Find available cars"
    >
      <SelectField label="Pickup branch" value={form.location} onChange={set("location")}>
        <option value="">Any branch</option>
        {locations.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </SelectField>
      <TextField label="Pickup date" type="date" min={today} value={form.from} onChange={set("from")} />
      <TextField label="Return date" type="date" min={form.from} value={form.to} onChange={set("to")} error={error} />
      <Button type="submit" size="lg" icon={<Search className="h-4 w-4" aria-hidden />}>
        Find cars
      </Button>
    </form>
  );
}
