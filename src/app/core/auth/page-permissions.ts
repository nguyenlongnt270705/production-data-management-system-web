/** Ít nhất một quyền trong nhóm → được thấy / vào trang tương ứng. */
export const USER_PAGE_PERMISSIONS = [
  'USER_VIEW',
  'USER_CREATE',
  'USER_UPDATE',
  'USER_CHANGE_STATUS',
  'USER_ASSIGN_ROLE',
  'USER_DELETE',
] as const;

export const ROLE_PAGE_PERMISSIONS = [
  'ROLE_VIEW',
  'ROLE_CREATE',
  'ROLE_UPDATE',
  'ROLE_DELETE',
  'ROLE_ASSIGN_PERMISSION',
] as const;
