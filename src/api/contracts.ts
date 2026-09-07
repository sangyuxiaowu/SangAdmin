export interface ApiResponse<T> {
  code: number;
  msg: string;
  data: T;
}

export interface PagedResponse<T> {
  data: T[];
  count: number;
  page: number;
  size: number;
}

export interface LoginRequest {
  userName: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  expiration: string;
  user: UserDto;
}

export interface UserRoleDto {
  id: number;
  name: string;
  displayName: string;
}

export interface UserQueryParameters {
  userName?: string;
  keyword?: string;
  roleId?: number | string;
  isEnabled?: boolean;
  pageIndex?: number;
  pageSize?: number;
}

export interface UserDto {
  id: number;
  uid: string;
  userName: string;
  nickname: string | null;
  email: string;
  emailConfirmed: boolean;
  phoneNumber: string | null;
  phoneNumberConfirmed: boolean;
  bio: string | null;
  lastLoginAt: string | null;
  isEnabled: boolean;
  isAdministrator: boolean;
  roles: UserRoleDto[];
  permissions: string[];
}

export interface RoleDto {
  id: number;
  name: string;
  displayName: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  userCount: number;
  isAdministrator: boolean;
  permissions: string[];
}

export interface ResourceDto {
  resourceKey: string;
  resourceName: string;
  actions: ResourceActionDto[];
}

export interface ResourceActionDto {
  actionKey: string;
  actionName: string;
  description: string;
  permission: string;
}

export interface CreateUserRequest {
  userName: string;
  nickname: string;
  email: string;
  phoneNumber: string | null;
  password: string;
  isEnabled: boolean;
}

export interface UpdateUserRequest {
  nickname: string;
  email: string;
  phoneNumber: string | null;
}

export interface UpdateUserStatusRequest {
  isEnabled: boolean;
}

export interface UpdateUserAuthorizationRequest {
  roles: string[];
  permissions: string[];
}

export interface UpdateProfileRequest {
  nickname: string;
  email: string;
  phoneNumber: string | null;
  bio: string | null;
}

export interface CreateRoleRequest {
  name: string;
  displayName: string;
  description: string;
  permissions: string[];
}

export interface UpdateRoleRequest {
  displayName: string;
  description: string;
  permissions: string[];
}

export interface AuthSecuritySettings {
  failureWindowMinutes: number;
  maxAttempts: number;
  autoBanMinutes: number;
  enableAccountLockout: boolean;
}

export interface AuthIpBanInfo {
  id: number;
  ip: string;
  attempts: number;
  bannedUntil: string;
  reason: string | null;
  isManual: boolean;
}

export interface BanIpRequest {
  ip: string;
  durationMinutes: number;
  reason: string | null;
}
