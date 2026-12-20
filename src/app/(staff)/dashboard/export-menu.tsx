"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

const EXPORTS = [
  { type: "vehicles", label: "Vehicles (CSV)" },
  { type: "reservations", label: "Reservations (CSV)" },
  { type: "transactions", label: "Transactions (CSV)" },
  { type: "customers", label: "Customers (CSV)" },
];

export function ExportMenu({ allowed }: { allowed: string[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const items = EXPORTS.filter((e) => allowed.includes(e.type));
  return (
    <div className="relative" ref={ref}>
      <Button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" icon={<Upload className="h-4 w-4" aria-hidden />}>
        Export <ChevronDown className="h-4 w-4" aria-hidden />
      </Button>
      {open && (
        <div role="menu" className="animate-fade-in absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-line bg-card p-2 shadow-xl">
          {items.map((e) => (
            <a key={e.type} role="menuitem" href={`/api/export/${e.type}`} download onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-sm hover:bg-card-muted">
              {e.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
