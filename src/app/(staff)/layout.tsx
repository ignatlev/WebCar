import type { Metadata } from "next";
import { AppFrame } from "@/components/layout/app-frame";
import { MAIN_NAV, OTHER_NAV } from "@/components/layout/nav";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function StaffLayout({ children }: LayoutProps<"/">) {
  const user = await requireStaff();
  return (
    <AppFrame user={{ name: user.name, email: user.email, role: user.role }} mainNav={MAIN_NAV} otherNav={OTHER_NAV}>
      {children}
    </AppFrame>
  );
}
