import type {
  ApiResponse,
  AuthIpBanInfo,
  AuthSecuritySettings,
  BanIpRequest,
  CreateRoleRequest,
  CreateUserRequest,
  LoginRequest,
  LoginResponse,
  PagedResponse,
  ResourceDto,
  RoleDto,
  UpdateProfileRequest,
  UpdateRoleRequest,
  UpdateUserAuthorizationRequest,
  UpdateUserRequest,
  UpdateUserStatusRequest,
  UserDto,
  UserQueryParameters,
} from './contracts';
import { ALL_PERMISSIONS, DEFAULT_ROLES, DEFAULT_USERS } from '$mock';
import { ulid } from 'ulid';

const success = <T>(data: T): ApiResponse<T> => ({
  code: 0,
  msg: 'success',
  data,
});

const failure = <T>(msg: string): ApiResponse<T> => ({
  code: 1,
  msg,
  data: undefined as T,
});

const roleIds = new Map(DEFAULT_ROLES.map(role => [role.id, ulid()]));
const normalizePhoneNumber = (phoneNumber: string | null) => phoneNumber?.trim() || null;
const contactConflict = (email: string, phoneNumber: string | null, excludedUserId?: string) => {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhoneNumber = normalizePhoneNumber(phoneNumber);
  const candidates = users.filter(user => user.id !== excludedUserId);

  if (candidates.some(user => user.email.trim().toLowerCase() === normalizedEmail)) {
    return '邮箱已被使用';
  }
  if (normalizedPhoneNumber && candidates.some(user => user.phoneNumber === normalizedPhoneNumber)) {
    return '手机号已被使用';
  }
  return null;
};

const toUserDto = (user: (typeof DEFAULT_USERS)[number]): UserDto => {
  const userRoleIds = user.roleIds && user.roleIds.length > 0
    ? user.roleIds
    : (user.roleId ? [user.roleId] : []);
  const userRoles = userRoleIds
    .map(id => DEFAULT_ROLES.find(role => role.id === id))
    .filter(role => role !== undefined);

  const isAdministrator = Boolean(
    user.isAdministrator ||
    DEFAULT_ROLES.some(role =>
      (user.roleIds?.includes(role.id) || role.id === user.roleId) && role.isAdministrator
    )
  );

  return {
    id: ulid(),
    userName: user.username,
    nickname: user.name,
    email: user.email,
    emailConfirmed: true,
    phoneNumber: user.phone,
    phoneNumberConfirmed: true,
    bio: user.bio ?? null,
    lastLoginAt: user.lastLogin,
    isEnabled: user.status === 'active',
    isAdministrator,
    roles: userRoles.map(role => ({
      id: roleIds.get(role.id)!,
      name: role.code,
      displayName: role.name,
    })),
    permissions: (user.directPermissions as string[]) || [],
  };
};

const users = DEFAULT_USERS.map(toUserDto);
let currentUser: UserDto | null = null;
const roles: RoleDto[] = DEFAULT_ROLES.map(role => ({
  id: roleIds.get(role.id)!,
  name: role.code,
  displayName: role.name,
  description: role.description,
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
  userCount: DEFAULT_USERS.filter(user =>
    user.roleId === role.id || user.roleIds?.includes(role.id)
  ).length,
  isAdministrator: Boolean(role.isAdministrator),
  permissions: role.permissions,
}));
const resources = Object.values(ALL_PERMISSIONS.reduce<Record<string, ResourceDto>>((result, permission) => {
  const [resourceKey, actionKey] = permission.code.split(/[.:]/);
  const resource = result[resourceKey] ??= {
    resourceKey,
    resourceName: permission.category,
    actions: [],
  };
  resource.actions.push({
    actionKey,
    actionName: permission.name,
    description: permission.description,
    permission: permission.code,
  });
  return result;
}, {}));
let authSecuritySettings: AuthSecuritySettings = {
  failureWindowMinutes: 10,
  maxAttempts: 10,
  autoBanMinutes: 60,
  enableAccountLockout: false,
};
let authIpBans: AuthIpBanInfo[] = [];

export const mockApi = {
  login(request: LoginRequest): ApiResponse<LoginResponse> {
    const user = users.find(item => item.userName === request.userName);
    if (!user || !request.password) {
      return failure('用户名或密码错误');
    }

    currentUser = user;

    return success({
      token: `mock-token-${user.id}`,
      expiration: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      user,
    });
  },

  getProfile(): ApiResponse<UserDto> {
    if (!currentUser) {
      const userId = localStorage.getItem('sang_access_token')?.replace('mock-token-', '');
      currentUser = users.find(user => user.id === userId) ?? null;
    }
    return currentUser ? success(currentUser) : failure('登录状态已失效');
  },

  updateProfile(request: UpdateProfileRequest): ApiResponse<UserDto> {
    if (!currentUser) return failure('登录状态已失效');

    const phoneNumber = normalizePhoneNumber(request.phoneNumber);
    const conflict = contactConflict(request.email, phoneNumber, currentUser.id);
    if (conflict) return failure(conflict);

    const emailChanged = currentUser.email.toLowerCase() !== request.email.toLowerCase();
    const phoneChanged = currentUser.phoneNumber !== phoneNumber;
    currentUser = {
      ...currentUser,
      nickname: request.nickname,
      email: request.email.trim(),
      emailConfirmed: emailChanged ? false : currentUser.emailConfirmed,
      phoneNumber,
      phoneNumberConfirmed: phoneChanged ? false : currentUser.phoneNumberConfirmed,
      bio: request.bio,
    };
    return success(currentUser);
  },

  queryUsers(params?: UserQueryParameters): ApiResponse<PagedResponse<UserDto>> {
    const pageIndex = params?.pageIndex ?? 1;
    const pageSize = params?.pageSize ?? 10;
    let filtered = [...users];

    if (params?.userName) {
      filtered = filtered.filter(u => u.userName === params.userName);
    }
    if (params?.keyword) {
      const kw = params.keyword.toLowerCase();
      filtered = filtered.filter(u =>
        u.userName.toLowerCase().includes(kw) ||
        (u.nickname && u.nickname.toLowerCase().includes(kw)) ||
        u.email.toLowerCase().includes(kw) ||
        (u.phoneNumber && u.phoneNumber.includes(kw))
      );
    }
    if (params?.roleId !== undefined && params.roleId !== 'all') {
      filtered = filtered.filter(u => u.roles.some(r => r.id === params.roleId));
    }
    if (params?.isEnabled !== undefined) {
      filtered = filtered.filter(u => u.isEnabled === params.isEnabled);
    }

    const start = (pageIndex - 1) * pageSize;
    return success({
      data: filtered.slice(start, start + pageSize),
      count: filtered.length,
      page: pageIndex,
      size: pageSize,
    });
  },

  queryRoles(pageIndex = 1, pageSize = 10): ApiResponse<PagedResponse<RoleDto>> {
    return success({
      data: roles.slice((pageIndex - 1) * pageSize, pageIndex * pageSize),
      count: roles.length,
      page: pageIndex,
      size: pageSize,
    });
  },

  getResources(): ApiResponse<ResourceDto[]> {
    return success(resources);
  },

  getAuthSecuritySettings(): ApiResponse<AuthSecuritySettings> {
    return success(authSecuritySettings);
  },

  updateAuthSecuritySettings(settings: AuthSecuritySettings): ApiResponse<AuthSecuritySettings> {
    authSecuritySettings = settings;
    return success(authSecuritySettings);
  },

  getAuthIpBans(): ApiResponse<AuthIpBanInfo[]> {
    return success(authIpBans);
  },

  banAuthIp(request: BanIpRequest): ApiResponse<AuthIpBanInfo> {
    const item: AuthIpBanInfo = {
      id: Date.now(),
      ip: request.ip,
      attempts: 0,
      bannedUntil: new Date(Date.now() + request.durationMinutes * 60_000).toISOString(),
      reason: request.reason,
      isManual: true,
    };
    authIpBans = [item, ...authIpBans];
    return success(item);
  },

  unbanAuthIp(id: number): ApiResponse<object> {
    authIpBans = authIpBans.filter(item => item.id !== id);
    return success({});
  },

  clearAuthIpBans(): ApiResponse<number> {
    const count = authIpBans.length;
    authIpBans = [];
    return success(count);
  },

  createUser(request: CreateUserRequest): ApiResponse<UserDto> {
    const phoneNumber = normalizePhoneNumber(request.phoneNumber);
    const conflict = contactConflict(request.email, phoneNumber);
    if (conflict) return failure(conflict);

    const newUser: UserDto = {
      id: ulid(),
      userName: request.userName,
      nickname: request.nickname,
      email: request.email.trim(),
      emailConfirmed: false,
      phoneNumber,
      phoneNumberConfirmed: false,
      bio: null,
      lastLoginAt: null,
      isEnabled: request.isEnabled,
      isAdministrator: false,
      roles: [],
      permissions: [],
    };
    users.unshift(newUser);
    return success(newUser);
  },

  updateUser(id: string, request: UpdateUserRequest): ApiResponse<UserDto> {
    const user = users.find(u => u.id === id);
    if (!user) return failure('用户不存在');
    const phoneNumber = normalizePhoneNumber(request.phoneNumber);
    const conflict = contactConflict(request.email, phoneNumber, user.id);
    if (conflict) return failure(conflict);
    user.nickname = request.nickname;
    user.email = request.email.trim();
    user.phoneNumber = phoneNumber;
    return success(user);
  },

  updateUserStatus(id: string, request: UpdateUserStatusRequest): ApiResponse<UserDto> {
    const user = users.find(u => u.id === id);
    if (!user) return failure('用户不存在');
    user.isEnabled = request.isEnabled;
    return success(user);
  },

  updateUserAuthorization(id: string, request: UpdateUserAuthorizationRequest): ApiResponse<UserDto> {
    const user = users.find(u => u.id === id);
    if (!user) return failure('用户不存在');
    const assignedRoles = roles.filter(role => request.roles.includes(role.name));
    user.roles = assignedRoles.map(role => ({
      id: role.id,
      name: role.name,
      displayName: role.displayName,
    }));
    user.permissions = request.permissions;
    user.isAdministrator = roles.some(r => request.roles.includes(r.name) && r.isAdministrator);
    return success(user);
  },

  deleteUser(id: string): ApiResponse<object> {
    const index = users.findIndex(u => u.id === id);
    if (index >= 0) users.splice(index, 1);
    return success({});
  },

  resetPassword(id: string): ApiResponse<object> {
    const user = users.find(u => u.id === id);
    if (!user) return failure('用户不存在');
    return success({});
  },

  createRole(request: CreateRoleRequest): ApiResponse<RoleDto> {
    const newRole: RoleDto = {
      id: ulid(),
      name: request.name,
      displayName: request.displayName,
      description: request.description,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
      userCount: 0,
      isAdministrator: false,
      permissions: request.permissions,
    };
    roles.push(newRole);
    return success(newRole);
  },

  updateRole(id: string, request: UpdateRoleRequest): ApiResponse<RoleDto> {
    const role = roles.find(r => r.id === id);
    if (!role) return failure('角色不存在');
    role.displayName = request.displayName;
    role.description = request.description;
    role.permissions = request.permissions;
    role.updatedAt = new Date().toISOString().split('T')[0];
    return success(role);
  },

  deleteRole(id: string): ApiResponse<object> {
    const index = roles.findIndex(r => r.id === id);
    if (index >= 0) roles.splice(index, 1);
    return success({});
  },
};
