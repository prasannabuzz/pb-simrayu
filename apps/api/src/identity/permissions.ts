/** Everything a member of staff can be allowed to do. Roles are lists of these and can be edited. */
export const PERMISSIONS = [
  'orders.view', 'orders.edit', 'orders.resend', 'customers.view', 'customers.edit', 'refunds.view', 'refunds.request', 'refunds.approve', 'suppliers.view', 'suppliers.manage', 'costs.view',
  'catalogue.edit', 'pricing.view', 'pricing.edit', 'promotions.edit', 'finance.view', 'finance.edit', 'content.view', 'content.edit', 'content.publish', 'users.manage', 'audit.view',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** The table in docs/03-architecture.md. Used once, when the database is first filled. */
export const DEFAULT_ROLES: Record<string, Permission[]> = {
  'Super Administrator': [...PERMISSIONS],
  'Operations Manager': ['orders.view', 'orders.edit', 'orders.resend', 'customers.view', 'customers.edit', 'refunds.view', 'refunds.request', 'refunds.approve', 'suppliers.view', 'suppliers.manage', 'costs.view', 'catalogue.edit', 'pricing.view', 'pricing.edit', 'finance.view', 'content.view', 'audit.view'],
  'Operations Staff': ['orders.view', 'orders.edit', 'orders.resend', 'customers.view', 'refunds.view', 'refunds.request', 'suppliers.view'],
  'Finance Manager': ['orders.view', 'refunds.view', 'refunds.request', 'refunds.approve', 'costs.view', 'pricing.view', 'pricing.edit', 'finance.view', 'finance.edit'],
  'Finance Staff': ['orders.view', 'refunds.view', 'refunds.request', 'costs.view', 'pricing.view', 'finance.view', 'finance.edit'],
  'Customer Support': ['orders.view', 'orders.resend', 'customers.view', 'refunds.view', 'refunds.request'],
  'Marketing Manager': ['promotions.edit', 'content.view', 'content.edit'],
  'Content Manager': ['content.view', 'content.edit', 'content.publish'],
};
