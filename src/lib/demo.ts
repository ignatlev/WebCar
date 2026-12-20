import "server-only";

export const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@webcar.test", password: "Webcar-Admin-2026" },
  { role: "Manager", email: "manager@webcar.test", password: "Webcar-Manager-2026" },
  { role: "Employee", email: "employee@webcar.test", password: "Webcar-Staff-2026" },
  { role: "Customer", email: "customer@webcar.test", password: "Webcar-Customer-2026" },
];

export function demoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}
