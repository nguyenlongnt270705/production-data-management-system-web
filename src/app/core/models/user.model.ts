export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface UserRoleInfo {
  id: number;
  name: string;
}

export interface UserDto {
  id: number;
  userCode: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  address: string | null;
  dateOfBirth: string | null;
  status: UserStatus;
  roles: UserRoleInfo[];
}

export interface SearchUserFilter {
  userCode?: string | null;
  fullName?: string | null;
  email?: string | null;
  status?: UserStatus | null;
  roleId?: number | null;
}

export interface SearchPagination {
  page: number;
  size: number;
}

export interface SearchSort {
  field: string;
  order: 'ASC' | 'DESC';
}

export interface SearchRequest<T> {
  pagination?: SearchPagination;
  sort?: SearchSort | null;
  filter?: T | null;
}

export interface SearchResponse<T> {
  data: T[];
  total: number;
}

export interface ChangeUserStatusRequest {
  status: UserStatus;
}

export interface CreateUserRequest {
  userCode: string;
  email: string;
  password: string;
  fullName: string;
  phoneNumber: string;
  address: string | null;
  dateOfBirth: string;
  roleIds: number[];
  permissionIds: number[];
}

export interface UserDetailDto extends UserDto {
  permissions?: { id: number; code: string; name: string; description: string | null }[];
}
