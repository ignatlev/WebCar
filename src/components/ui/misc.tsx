import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/cn";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 rounded-2xl bg-primary-soft p-3 text-primary">{icon ?? <Inbox className="h-6 w-6" aria-hidden />}</div>
      <p className="font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DemoNotice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200", className)}>
      {children}
    </p>
  );
}

export function Pagination({ page, pageCount, makeHref, total }: { page: number; pageCount: number; makeHref: (page: number) => string; total?: number }) {
  if (pageCount <= 1) return total !== undefined ? <p className="px-5 py-4 text-sm text-muted">{total} result{total === 1 ? "" : "s"}</p> : null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  const cls = "inline-flex h-9 min-w-9 items-center justify-center rounded-xl px-2 text-sm font-medium";
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      {total !== undefined && <p className="text-sm text-muted">{total} results</p>}
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link href={makeHref(page - 1)} className={cn(cls, "text-ink hover:bg-card-muted")} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </Link>
        ) : (
          <span className={cn(cls, "text-muted/50")} aria-hidden>
            <ChevronLeft className="h-4 w-4" />
          </span>
        )}
        {pages.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && pages[i - 1] !== p - 1 && <span className="px-1 text-muted">…</span>}
            <Link
              href={makeHref(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(cls, p === page ? "bg-primary text-white" : "text-ink hover:bg-card-muted")}
            >
              {p}
            </Link>
          </span>
        ))}
        {page < pageCount ? (
          <Link href={makeHref(page + 1)} className={cn(cls, "text-ink hover:bg-card-muted")} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span className={cn(cls, "text-muted/50")} aria-hidden>
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </nav>
  );
}

export function StatCard({ label, value, icon, hint, tone = "primary" }: { label: string; value: ReactNode; icon: ReactNode; hint?: ReactNode; tone?: "primary" | "green" | "amber" | "blue" | "red" }) {
  const toneCls = {
    primary: "bg-primary-soft text-primary",
    green: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
    blue: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300",
    red: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
  }[tone];
  return (
    <div className="flex min-w-0 flex-col items-start gap-3 rounded-3xl border border-line/60 bg-card p-4 shadow-card sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <div className={cn("shrink-0 rounded-2xl p-2.5 sm:p-3", toneCls)}>{icon}</div>
      <div className="w-full min-w-0">
        <p className="truncate text-xs font-medium text-muted sm:text-sm">{label}</p>
        <p className="text-lg font-bold leading-tight text-ink break-words sm:truncate sm:text-2xl">{value}</p>
        {hint && <p className="truncate text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export const tableClass = {
  wrap: "relative overflow-x-auto",
  table: "w-full min-w-[640px] text-left text-sm",
  th: "whitespace-nowrap px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted",
  td: "px-5 py-3.5 align-middle",
  tr: "border-t border-line hover:bg-card-muted/60 transition-colors",
};
