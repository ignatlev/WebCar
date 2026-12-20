"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { titleCase } from "@/lib/format";
import { VEHICLE_CATEGORIES } from "@/lib/validation";

export function CarsFilter({ category, sort, sorts }: { category: string; sort: string; sorts: { value: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function update(key: string, value: string) {
    const q = new URLSearchParams(params.toString());
    if (value) q.set(key, value);
    else q.delete(key);
    router.replace(`${pathname}?${q.toString()}#available-cars`, { scroll: false });
  }

  return (
    <div className="relative" ref={ref}>
      <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />}>
        Filter by{category ? " (1)" : ""}
      </Button>
      {open && (
        <div className="animate-fade-in absolute right-0 z-20 mt-2 w-64 space-y-3 rounded-2xl border border-line bg-card p-4 shadow-xl">
          <SelectField label="Category" value={category} onChange={(e) => update("category", e.target.value)}>
            <option value="">All categories</option>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {titleCase(c)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Sort by" value={sort} onChange={(e) => update("sort", e.target.value)}>
            {sorts.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </SelectField>
        </div>
      )}
    </div>
  );
}
