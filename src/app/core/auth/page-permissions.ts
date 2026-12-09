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

export const PERMISSION_PAGE_PERMISSIONS = [
  'PERMISSION_VIEW',
  'PERMISSION_CREATE',
  'PERMISSION_UPDATE',
  'PERMISSION_DELETE',
] as const;

export const API_RULE_PAGE_PERMISSIONS = [
  'API_RULE_VIEW',
  'API_RULE_CREATE',
  'API_RULE_UPDATE',
  'API_RULE_DELETE',
] as const;

/** Quyền SESSION_VIEW → vào trang phiên sản xuất. */
export const SESSION_PAGE_PERMISSIONS = ['SESSION_VIEW'] as const;

/** Quyền APPROVAL_VIEW → vào trang yêu cầu phê duyệt. */
export const APPROVAL_PAGE_PERMISSIONS = ['APPROVAL_VIEW'] as const;
