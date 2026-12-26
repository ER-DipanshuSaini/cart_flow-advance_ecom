export const ADMIN_ROLES = [
  { value: 'Super Admin', label: 'Super Admin', badge: 'brand' },
  { value: 'Catalog Manager', label: 'Catalog Manager', badge: 'info' },
  { value: 'Orders & Logistics', label: 'Orders & Logistics', badge: 'warning' },
  { value: 'Support Lead', label: 'Support Lead', badge: 'neutral' },
];

export const ADMIN_STATUSES = [
  { value: 'Active', label: 'Active', badge: 'completed' },
  { value: 'Suspended', label: 'Suspended', badge: 'danger' },
];

export function getRoleMeta(roleValue) {
  return ADMIN_ROLES.find((r) => r.value === roleValue) || { label: roleValue, badge: 'neutral' };
}

export function getAdminStatusMeta(statusValue) {
  return (
    ADMIN_STATUSES.find((s) => s.value === statusValue) || {
      label: statusValue || 'Active',
      badge: 'completed',
    }
  );
}
