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
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
}

export interface SearchUserFilter {
  userCode?: string | null;
  fullName?: string | null;
  email?: string | null;
  status?: UserStatus | null;
  roleId?: number | null;
}

export interface ExportUserRequest {
  userIds?: number[] | null;
  userCode?: string | null;
  fullName?: string | null;
  email?: string | null;
  status?: UserStatus | null;
  roleId?: number | null;
}

export interface ExportResponse {
  fileName: string;
  contentType: string;
  content: string;
}

export interface ImportExcelResult {
  headers: { title: string; key: string; colIndex: number }[];
  rows: { data: Record<string, unknown>; fieldErrors: Record<string, string> }[];
  success: number;
  skipped: number;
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

export interface UpdateUserRequest {
  fullName: string;
  phoneNumber: string | null;
  address: string | null;
  dateOfBirth: string | null;
}

export interface UserDetailDto extends UserDto {
  permissions?: { id: number; code: string; name: string; description: string | null }[];
  avatarUrl?: string | null;
}
