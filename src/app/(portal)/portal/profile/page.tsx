import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/misc";
import { CustomerForm } from "@/components/customers/customer-form";
import { PasswordSettings } from "@/app/(staff)/settings/settings-forms";

export const metadata: Metadata = { title: "My profile" };

export default async function PortalProfilePage() {
  const user = await requireCustomer();
  const customer = await db.customer.findUniqueOrThrow({ where: { id: user.customerId } });
  return (
    <>
      <PageHeader title="My profile" description="Keep your contact and driving licence details up to date." />
      <div className="space-y-6">
        <CustomerForm mode="portal" endpoint="/api/portal/profile" redirectTo="/portal/profile" initial={customer} />
        <PasswordSettings />
      </div>
    </>
  );
}
