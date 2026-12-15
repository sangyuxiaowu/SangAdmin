import type {
  ApiResponse,
  AdminTwoFactorResetResult,
  AuthAuditLogItem,
  AuthAuditLogQueryParameters,
  AuthIpBanInfo,
  AuthSecuritySettings,
  BanIpRequest,
  CompletePasskeyAssertion,
  CompletePasskeyRegistration,
  CreateRoleRequest,
  CreateUserRequest,
  LoginRequest,
  LoginResponse,
  PagedResponse,
  PasskeyAssertionOptions,
  PasskeyItem,
  PasskeyRegistrationOptions,
  PasskeyRegistrationResult,
  RecoveryLoginResult,
  ResourceDto,
  RoleDto,
  SystemPolicySettings,
  SystemMode,
  TwoFactorSetup,
  TwoFactorSetupCompletion,
  TwoFactorStatus,
  TwoFactorVerification,
  UpdateProfileRequest,
  UpdateRoleRequest,
  UpdateUserAuthorizationRequest,
  UpdateUserRequest,
  UpdateUserStatusRequest,
  UserDto,
  UserQueryParameters,
} from './contracts';
import { ALL_PERMISSIONS, DEFAULT_ORG_TREE, DEFAULT_ROLES, DEFAULT_USERS } from '$mock';
import { ulid } from 'ulid';
import { createMockOrganizationApi, mockOrganizations } from './mockOrganizationApi';

const mockSystemMode: SystemMode = { organizationEnabled: true, rootOrganizationId: DEFAULT_ORG_TREE[0].id };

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
    organizationId: isAdministrator ? mockSystemMode.rootOrganizationId : (mockOrganizations.find(node => node.name === user.department)?.id ?? mockSystemMode.rootOrganizationId),
    organizationName: isAdministrator ? mockOrganizations[0].name : user.department,
    concurrencyStamp: ulid(),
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
let mockTwoFactorEnabled = false;
let mockRecoveryCodes: string[] = [];
let mockTwoFactorVerifiedUntil: string | null = null;
let mockVerificationMethod: 'totp' | 'passkey' | 'recovery' | null = null;
const hasMockSecurityProof = () => Boolean(mockTwoFactorVerifiedUntil && Date.parse(mockTwoFactorVerifiedUntil) > Date.now());
const mockAuthenticatorKey = 'JBSWY3DPEHPK3PXP';
const mockTwoFactorChallenge = 'mock-two-factor-challenge';
let mockPasskeys: PasskeyItem[] = [];
const mockRegistrationTypes = new Map<string, PasskeyItem['type']>();
const toBase64Url = (bytes: Uint8Array) => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
const createMockChallenge = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
const mockTwoFactorSummary = (): LoginResponse['twoFactor'] => ({
  enabled: systemPolicy.twoFactorEnabled,
  required: systemPolicy.twoFactorEnabled && systemPolicy.requireTwoFactorAuthentication,
  totpEnabled: mockTwoFactorEnabled,
  passkeyCount: mockPasskeys.length,
  recoveryCodesRemaining: mockRecoveryCodes.length,
});
let systemPolicy: SystemPolicySettings = {
  idleSessionTimeoutMinutes: 15,
  minimumPasswordLength: 12,
  apiRequestsPerMinute: 1000,
  auditLogPersistenceEnabled: true,
  auditLogRetentionDays: 90,
  twoFactorEnabled: true,
  requireTwoFactorAuthentication: false,
  maintenanceMode: false,
};
const authAuditLogs: AuthAuditLogItem[] = [
  { id: 1, serviceName: 'auth-service', action: 'auth.login.success', resourceType: 'account', resourceId: 'usr-1', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-login-001', traceId: '9f6b6a8e1c924e2eb8d49f1455b31d01', summary: '登录成功', occurredAtUtc: '2026-09-10T08:30:00.000Z' },
  { id: 2, serviceName: 'auth-service', action: 'users.authorization.update', resourceType: 'user', resourceId: 'usr-3', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-admin-002', traceId: '2c49af493fa14809954354e32d7ac8bb', summary: '更新用户角色和直接权限', occurredAtUtc: '2026-09-10T08:10:00.000Z' },
  { id: 3, serviceName: 'auth-service', action: 'auth.login.failure', resourceType: 'account', resourceId: 'unknown-user', outcome: 'failure', actorUserId: null, actorUserName: null, clientIp: '203.0.113.21', correlationId: 'demo-login-003', traceId: '60d752da70cb4ee5b4bdb3a741a210f0', summary: '用户名或密码错误', occurredAtUtc: '2026-09-10T07:45:00.000Z' },
  { id: 4, serviceName: 'auth-service', action: 'auth-security.ip-ban', resourceType: 'ip', resourceId: '203.0.113.21', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-security-004', traceId: '3b6dac7c0d654d8f9617c95eb0312961', summary: '手动封禁 IP', occurredAtUtc: '2026-09-10T07:46:00.000Z' },
  { id: 5, serviceName: 'auth-service', action: 'users.status.update', resourceType: 'user', resourceId: 'usr-10', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-admin-005', traceId: '1a3c1ddc2cda4f16bc176c4d21d62f3a', summary: '禁用用户', occurredAtUtc: '2026-09-10T07:30:00.000Z' },
  { id: 6, serviceName: 'auth-service', action: 'users.delete', resourceType: 'user', resourceId: 'usr-12', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-admin-006', traceId: 'f291850cbb6948cf900dc46bc06ecf18', summary: '删除用户', occurredAtUtc: '2026-09-10T07:20:00.000Z' },
  { id: 7, serviceName: 'auth-service', action: 'auth.logout', resourceType: 'account', resourceId: 'usr-3', outcome: 'success', actorUserId: 'usr-3', actorUserName: '陈明哲', clientIp: '180.168.90.12', correlationId: 'demo-login-007', traceId: 'bd074213ab3342e9af91c92e09b00712', summary: '用户主动退出登录', occurredAtUtc: '2026-09-10T07:00:00.000Z' },
  { id: 8, serviceName: 'auth-service', action: 'users.password.reset', resourceType: 'user', resourceId: 'usr-8', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-admin-008', traceId: '5d2cc0535d7949839bfa6716c43f9014', summary: '管理员重置用户密码', occurredAtUtc: '2026-09-10T06:50:00.000Z' },
  { id: 9, serviceName: 'auth-service', action: 'roles.delete', resourceType: 'role', resourceId: 'role-legacy', outcome: 'success', actorUserId: 'usr-1', actorUserName: '周明远', clientIp: '192.168.1.18', correlationId: 'demo-admin-009', traceId: 'c4f19a70e7504e398bd5a6c660623103', summary: '删除角色', occurredAtUtc: '2026-09-10T06:40:00.000Z' },
];

export const mockApi = {
  ...createMockOrganizationApi(users, roles, () => currentUser),
  getSystemPolicySettings(): ApiResponse<SystemPolicySettings> {
    return success({ ...systemPolicy });
  },

  updateSystemPolicySettings(settings: SystemPolicySettings): ApiResponse<SystemPolicySettings> {
    systemPolicy = { ...settings };
    return success({ ...systemPolicy });
  },

  login(request: LoginRequest): ApiResponse<LoginResponse> {
    const user = users.find(item => item.userName === request.userName);
    if (!user || !request.password) {
      return failure('用户名或密码错误');
    }

    if (systemPolicy.maintenanceMode && !user.isAdministrator) {
      return { ...failure<LoginResponse>('系统正在维护，请稍后再试'), code: 503 };
    }

    currentUser = user;
    if (systemPolicy.twoFactorEnabled && (mockTwoFactorEnabled || mockPasskeys.length > 0)) {
      return success({
        requiresTwoFactor: true,
        challengeToken: mockTwoFactorChallenge,
        twoFactor: mockTwoFactorSummary(),
        availableTwoFactorMethods: [
          ...(mockTwoFactorEnabled ? ['totp' as const] : []),
          ...(mockPasskeys.length > 0 ? ['passkey' as const] : []),
        ],
        clientPolicy: {
          idleSessionTimeoutMinutes: systemPolicy.idleSessionTimeoutMinutes,
          minimumPasswordLength: systemPolicy.minimumPasswordLength,
        },
      });
    }
    if (systemPolicy.twoFactorEnabled && systemPolicy.requireTwoFactorAuthentication) {
      return success({
        requiresTwoFactorSetup: true,
        challengeToken: mockTwoFactorChallenge,
        twoFactor: mockTwoFactorSummary(),
        clientPolicy: {
          idleSessionTimeoutMinutes: systemPolicy.idleSessionTimeoutMinutes,
          minimumPasswordLength: systemPolicy.minimumPasswordLength,
        },
      });
    }

    currentUser = user;

    return success({
      token: `mock-token-${user.id}`,
      systemMode: mockSystemMode,
      expiration: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      user,
      twoFactor: mockTwoFactorSummary(),
      clientPolicy: {
        idleSessionTimeoutMinutes: systemPolicy.idleSessionTimeoutMinutes,
        minimumPasswordLength: systemPolicy.minimumPasswordLength,
      },
    });
  },

  loginTwoFactor(challengeToken: string, code: string): ApiResponse<LoginResponse> {
    if (challengeToken !== mockTwoFactorChallenge || !mockTwoFactorEnabled || !/^\d{6}$/.test(code)) return failure('动态验证码无效');
    const user = currentUser ?? users[0];
    return success({
      token: `mock-token-${user.id}`,
      systemMode: mockSystemMode,
      expiration: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      user,
      twoFactor: mockTwoFactorSummary(),
      clientPolicy: {
        idleSessionTimeoutMinutes: systemPolicy.idleSessionTimeoutMinutes,
        minimumPasswordLength: systemPolicy.minimumPasswordLength,
      },
    });
  },

  recoverAccount(challengeToken: string, recoveryCode: string): ApiResponse<RecoveryLoginResult> {
    if (!systemPolicy.twoFactorEnabled) return failure('当前系统未启用双因素认证功能');
    if (challengeToken !== mockTwoFactorChallenge || !mockRecoveryCodes.includes(recoveryCode)) {
      return failure('恢复码无效');
    }
    mockRecoveryCodes = mockRecoveryCodes.filter(code => code !== recoveryCode);
    const user = currentUser ?? users[0];
    currentUser = user;
    const validUntilUtc = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    mockTwoFactorVerifiedUntil = validUntilUtc;
    mockVerificationMethod = 'recovery';
    return success({
      login: {
        token: `mock-token-${user.id}`,
        systemMode: mockSystemMode,
        expiration: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        user,
        twoFactor: mockTwoFactorSummary(),
        clientPolicy: {
          idleSessionTimeoutMinutes: systemPolicy.idleSessionTimeoutMinutes,
          minimumPasswordLength: systemPolicy.minimumPasswordLength,
        },
      },
      recoveryToken: 'mock-recovery-grant',
      validUntilUtc,
    });
  },

  beginRequiredTwoFactorSetup(_challengeToken: string): ApiResponse<TwoFactorSetup> {
    const account = currentUser?.email ?? 'admin@sang.cool';
    return success({ sharedKey: mockAuthenticatorKey, account, authenticatorUri: `otpauth://totp/SangAdmin:${encodeURIComponent(account)}?secret=${mockAuthenticatorKey}&issuer=SangAdmin` });
  },

  completeRequiredTwoFactorSetup(_challengeToken: string, _code: string): ApiResponse<TwoFactorSetupCompletion> {
    mockTwoFactorEnabled = true;
    mockRecoveryCodes = Array.from({ length: 10 }, (_, index) => `DEMO-${String(index + 1).padStart(4, '0')}`);
    return success({ recoveryCodes: [...mockRecoveryCodes] });
  },

  getTwoFactorStatus(): ApiResponse<TwoFactorStatus> {
    const verified = hasMockSecurityProof();
    return success({
      enabled: mockTwoFactorEnabled,
      recoveryCodesRemaining: mockRecoveryCodes.length,
      verifiedUntilUtc: verified ? mockTwoFactorVerifiedUntil : null,
      verificationMethod: verified ? mockVerificationMethod : null,
      hasPasskeys: mockPasskeys.length > 0,
    });
  },

  beginTwoFactorSetup(): ApiResponse<TwoFactorSetup> {
    const account = currentUser?.email ?? 'admin@sang.cool';
    return success({ sharedKey: mockAuthenticatorKey, account, authenticatorUri: `otpauth://totp/SangAdmin:${encodeURIComponent(account)}?secret=${mockAuthenticatorKey}&issuer=SangAdmin` });
  },

  verifyTwoFactor(code: string): ApiResponse<TwoFactorVerification> {
    if (!mockTwoFactorEnabled || !/^\d{6}$/.test(code)) return failure('动态验证码无效');
    mockTwoFactorVerifiedUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    mockVerificationMethod = 'totp';
    return success({ validUntilUtc: mockTwoFactorVerifiedUntil, method: 'totp' });
  },

  completeTwoFactorSetup(_code: string): ApiResponse<TwoFactorSetupCompletion> {
    mockTwoFactorEnabled = true;
    mockRecoveryCodes = Array.from({ length: 10 }, (_, index) => `DEMO-${String(index + 1).padStart(4, '0')}`);
    return success({ recoveryCodes: [...mockRecoveryCodes] });
  },

  disableTwoFactor(): ApiResponse<object> {
    if (!hasMockSecurityProof()) {
      return failure('请先完成安全验证；验证通过后 5 分钟内可执行此操作');
    }
    mockTwoFactorEnabled = false;
    if (mockVerificationMethod === 'totp') {
      mockTwoFactorVerifiedUntil = null;
      mockVerificationMethod = null;
    }
    return success({});
  },

  regenerateTwoFactorRecoveryCodes(): ApiResponse<TwoFactorSetupCompletion> {
    if (!hasMockSecurityProof()) {
      return failure('请先完成安全验证；验证通过后 5 分钟内可执行此操作');
    }
    mockRecoveryCodes = Array.from({ length: 10 }, (_, index) => `DEMO-${String(index + 11).padStart(4, '0')}`);
    return success({ recoveryCodes: [...mockRecoveryCodes] });
  },

  getPasskeys(): ApiResponse<PasskeyItem[]> {
    return success(mockPasskeys.map(passkey => ({ ...passkey })));
  },

  createPasskeyRegistrationOptions(authenticatorType: PasskeyItem['type']): ApiResponse<PasskeyRegistrationOptions> {
    if ((mockTwoFactorEnabled || mockPasskeys.length > 0) && !hasMockSecurityProof()) {
      return failure('请先完成安全验证；验证通过后 5 分钟内有效');
    }
    const challengeToken = createMockChallenge();
    const user = currentUser ?? users[0];
    mockRegistrationTypes.set(challengeToken, authenticatorType);
    return success({
      challengeToken,
      options: {
        rp: { id: window.location.hostname, name: 'SangAdmin' },
        user: {
          id: toBase64Url(new TextEncoder().encode(user.id)),
          name: user.userName,
          displayName: user.nickname || user.userName,
        },
        challenge: createMockChallenge(),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        timeout: 60000,
        excludeCredentials: mockPasskeys.map(passkey => ({ id: passkey.credentialId, type: 'public-key' })),
        authenticatorSelection: {
          authenticatorAttachment: authenticatorType === 'platform' ? 'platform' : 'cross-platform',
          residentKey: 'required',
          requireResidentKey: true,
          userVerification: 'required',
        },
        attestation: 'none',
      },
    });
  },

  completePasskeyRegistration(request: CompletePasskeyRegistration): ApiResponse<PasskeyRegistrationResult> {
    const passkey: PasskeyItem = {
      id: ulid(),
      name: request.name,
      type: mockRegistrationTypes.get(request.challengeToken) ?? 'platform',
      credentialId: request.response.id,
      aaguid: '00000000-0000-0000-0000-000000000000',
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      isBackupEligible: false,
      isBackedUp: false,
    };
    mockRegistrationTypes.delete(request.challengeToken);
    mockPasskeys = [passkey, ...mockPasskeys.filter(item => item.credentialId !== passkey.credentialId)];
    const recoveryCodes = mockRecoveryCodes.length === 0
      ? Array.from({ length: 10 }, (_, index) => `DEMO-${String(index + 1).padStart(4, '0')}`)
      : [];
    if (recoveryCodes.length > 0) mockRecoveryCodes = recoveryCodes;
    return success({ credential: passkey, recoveryCodes });
  },

  renamePasskey(id: string, name: string): ApiResponse<PasskeyItem> {
    const passkey = mockPasskeys.find(item => item.id === id);
    if (!passkey) return failure('Passkey 凭据不存在');
    passkey.name = name;
    return success({ ...passkey });
  },

  deletePasskey(id: string): ApiResponse<object> {
    if (!hasMockSecurityProof()) return failure('请先完成安全验证；验证通过后 5 分钟内有效');
    mockPasskeys = mockPasskeys.filter(item => item.id !== id);
    return success({});
  },

  createPasskeyManagementOptions(): ApiResponse<PasskeyAssertionOptions> {
    return mockApi.createPasskeyAssertionOptions();
  },

  completePasskeyManagement(_challengeToken: string, _response: import('@simplewebauthn/browser').AuthenticationResponseJSON): ApiResponse<TwoFactorVerification> {
    if (mockPasskeys.length === 0) return failure('当前账号尚未绑定 Passkey');
    mockTwoFactorVerifiedUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    mockVerificationMethod = 'passkey';
    return success({ validUntilUtc: mockTwoFactorVerifiedUntil, method: 'passkey' });
  },

  createPasskeyAssertionOptions(_loginChallengeToken?: string): ApiResponse<PasskeyAssertionOptions> {
    return success({
      challengeToken: createMockChallenge(),
      options: {
        challenge: createMockChallenge(),
        rpId: window.location.hostname,
        timeout: 60000,
        userVerification: 'required',
        allowCredentials: mockPasskeys.map(passkey => ({ id: passkey.credentialId, type: 'public-key' })),
      },
    });
  },

  completePasskeyAssertion(request: CompletePasskeyAssertion): ApiResponse<LoginResponse> {
    const user = currentUser ?? users[0];
    currentUser = user;
    mockPasskeys = mockPasskeys.map(passkey => passkey.credentialId === request.response.id
      ? { ...passkey, lastUsedAt: new Date().toISOString() }
      : passkey);
    return success({
      token: `mock-token-${user.id}`,
      systemMode: mockSystemMode,
      expiration: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      user,
      twoFactor: mockTwoFactorSummary(),
      clientPolicy: {
        idleSessionTimeoutMinutes: systemPolicy.idleSessionTimeoutMinutes,
        minimumPasswordLength: systemPolicy.minimumPasswordLength,
      },
    });
  },

  getUser(id: string): ApiResponse<UserDto> {
    const user = users.find(user => user.id === id);
    return user ? success(user) : failure('用户不存在');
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

  queryAuthAuditLogs(params?: AuthAuditLogQueryParameters): ApiResponse<PagedResponse<AuthAuditLogItem>> {
    const pageIndex = params?.pageIndex ?? 1;
    const pageSize = params?.pageSize ?? 20;
    const keyword = params?.keyword?.trim().toLowerCase();
    let logs = [...authAuditLogs];
    if (keyword) {
      logs = logs.filter(log => [log.action, log.resourceType, log.resourceId, log.actorUserId, log.actorUserName, log.summary]
        .some(value => value?.toLowerCase().includes(keyword)));
    }
    if (params?.outcome) logs = logs.filter(log => log.outcome === params.outcome);
    if (params?.startedAtUtc) logs = logs.filter(log => log.occurredAtUtc >= params.startedAtUtc!);
    if (params?.endedAtUtc) logs = logs.filter(log => log.occurredAtUtc <= params.endedAtUtc!);
    const start = (pageIndex - 1) * pageSize;
    return success({ data: logs.slice(start, start + pageSize), count: logs.length, page: pageIndex, size: pageSize });
  },

  queryUsers(params?: UserQueryParameters): ApiResponse<PagedResponse<UserDto>> {
    const pageIndex = params?.pageIndex ?? 1;
    const pageSize = params?.pageSize ?? 10;
    let filtered = [...users];
    if (params?.organizationId) filtered = filtered.filter(user => user.organizationId === params.organizationId);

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
      organizationId: request.organizationId ?? null,
      organizationName: mockOrganizations.find(node => node.id === request.organizationId)?.name ?? null,
      concurrencyStamp: ulid(),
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

  resetUserTwoFactor(id: string): ApiResponse<AdminTwoFactorResetResult> {
    const user = users.find(item => item.id === id);
    if (!user) return failure('用户不存在');
    if (user.isAdministrator) return failure('超级管理员的 2FA 只能通过登录服务器上的 AdminBootstrap 工具清除');
    if (!hasMockSecurityProof() || mockVerificationMethod === 'recovery') return failure('请先完成本人 TOTP 或 Passkey 安全验证');
    mockTwoFactorEnabled = false;
    mockPasskeys = [];
    mockRecoveryCodes = [];
    mockTwoFactorVerifiedUntil = null;
    mockVerificationMethod = null;
    return success({ passkeyCount: 0, recoveryCodesRemaining: 0 });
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
