import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";
import { DEMO_ACCOUNTS, demoMode } from "@/lib/demo";
import { safeNext } from "@/lib/safe-redirect";
import { str } from "@/lib/search-params";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your WebCar account to manage reservations or the rental fleet.",
  robots: { index: false, follow: true },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = str(await searchParams, "next");
  const user = await getCurrentUser();
  if (user) redirect(safeNext(next, user.role) ?? (user.role === "CUSTOMER" ? "/portal" : "/dashboard"));

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-muted">Sign in to continue to WebCar.</p>
      <LoginForm demoAccounts={demoMode() ? DEMO_ACCOUNTS : []} next={next || undefined} />
      <p className="mt-6 text-center text-sm text-muted">
        New customer?{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
