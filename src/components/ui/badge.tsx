import { cn } from "@/lib/cn";
import { titleCase } from "@/lib/format";

const tones = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300",
  purple: "bg-primary-soft text-primary ring-primary/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
  red: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-300",
  gray: "bg-gray-100 text-gray-700 ring-gray-500/20 dark:bg-white/5 dark:text-gray-300",
} as const;

export type Tone = keyof typeof tones;

const STATUS_TONES: Record<string, Tone> = {
  AVAILABLE: "green",
  RESERVED: "blue",
  RENTED: "purple",
  MAINTENANCE: "amber",
  UNAVAILABLE: "gray",
  PENDING: "amber",
  CONFIRMED: "blue",
  ACTIVE: "purple",
  COMPLETED: "green",
  CANCELLED: "gray",
  INACTIVE: "gray",
  BLOCKED: "red",
  PAID: "green",
  PARTIAL: "amber",
  UNPAID: "red",
  REFUNDED: "gray",
  FAILED: "red",
  SCHEDULED: "blue",
  IN_PROGRESS: "amber",
  PAYMENT: "green",
  REFUND: "gray",
  EXPIRED: "gray",
  UPCOMING: "blue",
  OVERDUE: "red",
};

export function Badge({ children, tone = "gray", className }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", tones[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={STATUS_TONES[status] ?? "gray"} className={className}>
      {titleCase(status)}
    </Badge>
  );
}
