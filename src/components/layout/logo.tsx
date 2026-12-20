import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 text-ink" aria-label="WebCar home">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white shadow-md shadow-primary/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 17h-1a2 2 0 0 1-2-2v-3.5a2 2 0 0 1 .6-1.4l2.3-2.3A4 4 0 0 1 7.7 6.6h6.6a4 4 0 0 1 2.8 1.2l3.3 3.3a2 2 0 0 1 .6 1.4V15a2 2 0 0 1-2 2h-1" />
          <circle cx="7.5" cy="17" r="2" />
          <circle cx="16.5" cy="17" r="2" />
        </svg>
      </span>
      <span className="text-2xl font-semibold tracking-tight text-primary">WebCar</span>
    </Link>
  );
}
