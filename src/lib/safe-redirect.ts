export function safeNext(value: string | undefined | null, role: string): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.length > 300) return null;
  const isPortal = value === "/portal" || value.startsWith("/portal/");
  if (role === "CUSTOMER" ? !isPortal : isPortal) return null;
  return value;
}
