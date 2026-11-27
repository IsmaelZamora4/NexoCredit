export const platformRoles = ['super_admin'] as const;
export const storeRoles = ['store_admin', 'customer'] as const;
export const accountStatuses = ['active', 'inactive'] as const;

export type PlatformRole = (typeof platformRoles)[number];
export type StoreRole = (typeof storeRoles)[number];
export type AccountStatus = (typeof accountStatuses)[number];

export interface StoreMembership {
  storeId: string;
  storeName: string;
  storeSlug: string;
  role: StoreRole;
}
