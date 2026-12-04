export interface RoleDto {
  id: number;
  name: string;
  description: string | null;
  systemAdmin: boolean;
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
}

export interface SearchRoleFilter {
  name?: string | null;
}

export interface CreateRoleRequest {
  name: string;
  description: string | null;
}

export interface AssignPermissionsRequest {
  permissionIds: number[];
}

export interface PermissionDto {
  id: number;
  code: string;
  name: string;
  description: string | null;
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
}

export interface SearchPermissionFilter {
  code?: string | null;
  name?: string | null;
}

export interface PermissionRequest {
  code: string;
  name: string;
  description: string | null;
}

export interface RoleDetailDto extends RoleDto {
  permissions: PermissionDto[];
}
