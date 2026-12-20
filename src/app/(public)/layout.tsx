import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { Logo } from "@/components/layout/logo";
import { LinkButton } from "@/components/ui/button";
import { db } from "@/lib/db";

export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const [user, settings] = await Promise.all([getCurrentUser(), db.setting.findMany({ where: { key: { in: ["companyName", "supportEmail", "supportPhone", "address"] } } })]);
  const s = Object.fromEntries(settings.map((x) => [x.key, x.value]));
  const account = user ? (user.role === "CUSTOMER" ? { href: "/portal", label: "My account" } : { href: "/dashboard", label: "Dashboard" }) : null;

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="ml-4 hidden gap-6 text-sm font-medium sm:flex">
            <Link href="/cars" className="hover:text-primary">
              Our cars
            </Link>
            <Link href="/#locations" className="hover:text-primary">
              Locations
            </Link>
            <Link href="/#how-it-works" className="hover:text-primary">
              How it works
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {account ? (
              <LinkButton href={account.href} size="sm">
                {account.label}
              </LinkButton>
            ) : (
              <>
                <LinkButton href="/login" variant="ghost" size="sm">
                  Sign in
                </LinkButton>
                <LinkButton href="/register" size="sm">
                  Register
                </LinkButton>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line bg-card">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
          <div>
            <Logo />
            <p className="mt-3 text-muted">Car rental across Rīga, Jūrmala and Liepāja.</p>
          </div>
          <div>
            <h2 className="font-semibold">Explore</h2>
            <ul className="mt-3 space-y-2 text-muted">
              <li>
                <Link href="/cars" className="hover:text-primary">
                  All cars
                </Link>
              </li>
              <li>
                <Link href="/cars?category=ELECTRIC" className="hover:text-primary">
                  Electric cars
                </Link>
              </li>
              <li>
                <Link href="/cars?category=SUV" className="hover:text-primary">
                  SUVs &amp; family cars
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-primary">
                  Create an account
                </Link>
              </li>
            </ul>
          </div>
          <address className="not-italic text-muted">
            <h2 className="font-semibold text-ink">{s.companyName ?? "WebCar"}</h2>
            <p className="mt-3">{s.address}</p>
            <p>{s.supportPhone}</p>
            <p>{s.supportEmail}</p>
          </address>
        </div>
        <p className="border-t border-line px-4 py-4 text-center text-xs text-muted">
          © {new Date().getFullYear()} {s.companyName ?? "WebCar"}
        </p>
      </footer>
    </div>
  );
}
