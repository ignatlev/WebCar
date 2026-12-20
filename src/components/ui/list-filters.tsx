"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import { inputClass } from "./styles";
import { cn } from "@/lib/cn";

export type FilterSelect = { name: string; label: string; options: { value: string; label: string }[]; allLabel?: string };

export function ListFilters({ selects = [], searchPlaceholder = "Search…", searchName = "q" }: { selects?: FilterSelect[]; searchPlaceholder?: string; searchName?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get(searchName) ?? "");

  function apply(updates: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  useEffect(() => {
    if (q === (params.get(searchName) ?? "")) return;
    const t = setTimeout(() => apply({ [searchName]: q.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = selects.some((s) => params.get(s.name)) || !!params.get(searchName);

  return (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-center" role="search">
      <div className="relative min-w-0 flex-1 sm:min-w-56">
        <label htmlFor="list-search" className="sr-only">
          {searchPlaceholder}
        </label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input id="list-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className={cn(inputClass, "pl-10")} />
        {pending && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted" aria-label="Updating results" />}
      </div>
      {selects.map((s) => (
        <div key={s.name} className="sm:w-44">
          <label htmlFor={`filter-${s.name}`} className="sr-only">
            {s.label}
          </label>
          <select id={`filter-${s.name}`} value={params.get(s.name) ?? ""} onChange={(e) => apply({ [s.name]: e.target.value })} className={inputClass}>
            <option value="">{s.allLabel ?? `All ${s.label.toLowerCase()}`}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ))}
      {active && (
        <button
          type="button"
          onClick={() => {
            setQ("");
            startTransition(() => router.replace(pathname, { scroll: false }));
          }}
          className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden /> Clear
        </button>
      )}
    </div>
  );
}
