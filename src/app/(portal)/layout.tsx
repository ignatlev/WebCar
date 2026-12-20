import type { Metadata } from "next";
import { AppFrame } from "@/components/layout/app-frame";
import { PORTAL_NAV } from "@/components/layout/nav";
import { requireCustomer } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function PortalLayout({ children }: LayoutProps<"/">) {
  const user = await requireCustomer();
  return (
    <AppFrame user={{ name: user.name, email: user.email, role: user.role }} mainNav={PORTAL_NAV} searchAction="/cars">
      {children}
    </AppFrame>
  );
}
