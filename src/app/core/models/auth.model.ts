export interface ApiResponse<T> {
  code: number;
  errorCode: string;
  message: string;
  data: T;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  refreshExpiresIn: number;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  /** Gửi kèm để BE thu hồi refresh token khi đổi mật khẩu. */
  refreshToken?: string;
}

export interface RoleInfo {
  id: number;
  name: string;
  /** Vai trò quản trị hệ thống (SA). */
  systemAdmin?: boolean;
}

export interface PermissionInfo {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface UserProfile {
  id: number;
  userCode: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  address: string | null;
  dateOfBirth: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  roles: RoleInfo[];
  permissions: PermissionInfo[];
}
