import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { RegisterForm } from "./register-form";
import { str } from "@/lib/search-params";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a free WebCar customer account to book cars online and manage your reservations.",
  alternates: { canonical: "/register" },
};

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const next = str(await searchParams, "next");
  const user = await getCurrentUser();
  if (user) redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
      <p className="mt-2 text-muted">Book cars online and manage your rentals in one place.</p>
      <RegisterForm next={next || undefined} />
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
