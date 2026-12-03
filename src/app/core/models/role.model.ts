export interface RoleDto {
  id: number;
  name: string;
  description: string | null;
  systemAdmin: boolean;
}

export interface PermissionDto {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface RoleDetailDto extends RoleDto {
  permissions: PermissionDto[];
}
