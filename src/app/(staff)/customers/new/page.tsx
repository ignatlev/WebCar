import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/misc";
import { CustomerForm } from "@/components/customers/customer-form";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  await requireStaff("customers:write");
  return (
    <>
      <PageHeader title="Add customer" description="Create a customer profile for walk-in or phone bookings." />
      <CustomerForm />
    </>
  );
}
