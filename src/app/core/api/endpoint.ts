export const Endpoint = {
  auth: {
    login: '/api/auth/login',
    profile: '/api/auth/profile',
    changePassword: '/api/auth/change-password',
    refresh: '/api/auth/refresh',
    logout: '/api/auth/logout',
  },
  users: {
    search: '/api/users/search',
    create: '/api/users/create',
    byId: (id: number) => `/api/users/${id}`,
    status: (id: number) => `/api/users/${id}/status`,
    assignRolePermission: (id: number) => `/api/users/${id}/assign-role-permission`,
    resetPassword: (id: number) => `/api/users/${id}/reset-password`,
  },
  roles: {
    search: '/api/roles/search',
    create: '/api/roles/create',
    byId: (id: number) => `/api/roles/${id}`,
    permissions: (id: number) => `/api/roles/${id}/permissions`,
  },
  permissions: {
    search: '/api/permissions/search',
  },
  apiRules: {
    search: '/api/api-rules/search',
    create: '/api/api-rules/create',
    byId: (id: number) => `/api/api-rules/${id}`,
  },
} as const;
