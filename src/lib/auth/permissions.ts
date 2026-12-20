import type { Role } from "@/generated/prisma/enums";

export const PERMISSIONS = {
  "dashboard:view": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "vehicles:view": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "vehicles:write": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "vehicles:delete": ["ADMIN", "MANAGER"],
  "maintenance:write": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "customers:view": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "customers:write": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "customers:delete": ["ADMIN", "MANAGER"],
  "reservations:view": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "reservations:write": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "rentals:manage": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "deals:view": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "deals:write": ["ADMIN", "MANAGER"],
  "tracking:view": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "transactions:view": ["ADMIN", "MANAGER"],
  "transactions:write": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "transactions:refund": ["ADMIN", "MANAGER"],
  "statistics:view": ["ADMIN", "MANAGER"],
  "locations:write": ["ADMIN", "MANAGER"],
  "settings:manage": ["ADMIN"],
  "users:manage": ["ADMIN"],
  "portal:use": ["CUSTOMER"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export const STAFF_ROLES: readonly Role[] = ["ADMIN", "MANAGER", "EMPLOYEE"];

export function isStaff(role: Role | undefined | null): boolean {
  return !!role && STAFF_ROLES.includes(role);
}
