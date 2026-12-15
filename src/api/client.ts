import type {
  ApiResponse, AdminTwoFactorResetResult, AuthAuditLogItem, AuthAuditLogQueryParameters, AuthIpBanInfo,
  AuthSecuritySettings, BanIpRequest, CompletePasskeyAssertion, CompletePasskeyRegistration, CreateRoleRequest, CreateUserRequest,
  LoginRequest, LoginResponse, PagedResponse, PasskeyAssertionOptions, PasskeyItem, PasskeyRegistrationOptions,
  PasskeyRegistrationResult, RecoveryLoginResult, ResourceDto, RoleDto, SystemPolicySettings, TwoFactorSetup,
  TwoFactorSetupCompletion, TwoFactorStatus, TwoFactorVerification, UpdateProfileRequest, UpdateRoleRequest, UpdateUserAuthorizationRequest,
  UpdateUserRequest, UpdateUserStatusRequest, UserDto, UserQueryParameters,
  OrganizationAccessOptions, OrganizationDto, OrganizationTypeDto, OrganizationRequest, OrganizationScopeSettings,
} from './contracts';
import { clearClientPolicy, isClientPolicy, isSystemMode, saveClientPolicy } from './sessionPolicy';

const accessTokenKey = 'sang_access_token';
const recoveryGrantKey = 'sang_recovery_grant';
const isMockMode = import.meta.env.MODE === 'mock';
let isSessionExpirationPending = false;
let maintenanceActive = false;

export const authSessionExpiredEvent = 'sang:auth-session-expired';
export const systemMaintenanceEvent = 'sang:system-maintenance';

const acceptLoginResponse = (data: LoginResponse) => {
  if (!data.token || !data.user) return;
  if (!isClientPolicy(data.clientPolicy)) {
    throw new Error('登录响应缺少有效客户端策略，请更新服务后重新登录。');
  }
  if (!isSystemMode(data.systemMode)) {
    throw new Error('登录响应缺少有效系统模式，请重新登录。');
  }
  localStorage.setItem(accessTokenKey, data.token);
  saveClientPolicy(data.user.id, data.clientPolicy, data.systemMode);
  isSessionExpirationPending = false;
  maintenanceActive = false;
};

export class ApiError extends Error {
  readonly status: number;
  readonly maintenanceMode: boolean;

  constructor(message: string, status: number, maintenanceMode = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.maintenanceMode = maintenanceMode;
  }
}

export const getAccessToken = () => localStorage.getItem(accessTokenKey);
export const clearAccessToken = () => {
  localStorage.removeItem(accessTokenKey);
  sessionStorage.removeItem(recoveryGrantKey);
  clearClientPolicy();
  sessionStorage.removeItem('sang_session_locked');
  sessionStorage.removeItem('sang_last_activity');
};

const getRecoveryToken = () => {
  const saved = sessionStorage.getItem(recoveryGrantKey);
  if (!saved) return null;
  try {
    const grant = JSON.parse(saved) as { token: string; validUntilUtc: string };
    if (Date.parse(grant.validUntilUtc) <= Date.now()) {
      sessionStorage.removeItem(recoveryGrantKey);
      return null;
    }
    return grant.token;
  } catch {
    sessionStorage.removeItem(recoveryGrantKey);
    return null;
  }
};

interface ValidationError {
  field?: string;
  err?: string[];
}

interface ErrorResponse {
  msg?: string;
  data?: unknown;
}

const getErrorMessage = (response: ErrorResponse, status: number) => {
  const validationErrors = Array.isArray(response.data)
    ? (response.data as ValidationError[]).flatMap(item => Array.isArray(item.err)
      ? item.err.map(message => item.field ? `${item.field}: ${message}` : message) : [])
    : [];

  return validationErrors?.length ? validationErrors.join('\n') : response.msg || `请求失败（${status}）`;
};

const request = async <T>(path: string, init?: RequestInit, handleUnauthorized = true): Promise<ApiResponse<T>> => {
  const token = getAccessToken();
  const method = init?.method?.toUpperCase() ?? 'GET';
  const isLoginFlow = path === '/api/auth/login' || path === '/api/auth/recovery' || path.startsWith('/api/auth/passkeys/assertion/');
  const isSecurityManagement = path === '/api/auth/two-factor' || path === '/api/auth/two-factor/disable' ||
    path === '/api/auth/recovery-codes' || path === '/api/auth/two-factor/recovery-codes' || path.startsWith('/api/auth/two-factor/setup') ||
    path.startsWith('/api/auth/passkeys/registration/') || (method === 'DELETE' && path.startsWith('/api/auth/passkeys/'));
  const recoveryToken = isSecurityManagement ? getRecoveryToken() : null;
  if (maintenanceActive && token && !isLoginFlow && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    throw new ApiError('系统正在维护，请稍后再试', 503, true);
  }
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(recoveryToken ? { 'X-Recovery-Token': recoveryToken } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const isCurrentSession = token ? getAccessToken() === token : !getAccessToken();
    if (response.status === 401 && handleUnauthorized && isCurrentSession && !isSessionExpirationPending) {
      isSessionExpirationPending = true;
      clearAccessToken();
      window.setTimeout(() => window.dispatchEvent(new Event(authSessionExpiredEvent)), 0);
    }
    const error = await response.json().catch(() => ({})) as ErrorResponse;
    const maintenance = response.status === 503 && !!error.data && typeof error.data === 'object'
      && 'maintenanceMode' in error.data && error.data.maintenanceMode === true;
    if (maintenance && isCurrentSession) {
      maintenanceActive = true;
      window.dispatchEvent(new Event(systemMaintenanceEvent));
    }
    throw new ApiError(getErrorMessage(error, response.status), response.status, maintenance);
  }

  const result = await response.json() as ApiResponse<T>;
  if (result.code !== 0) {
    throw new Error(result.msg || '请求失败');
  }

  return result;
};

export const api = {
  async getOrganizationAccess(): Promise<ApiResponse<OrganizationAccessOptions>> {
    return isMockMode ? (await import('./mockApi')).mockApi.getOrganizationAccess()
      : request<OrganizationAccessOptions>('/api/organizations/access-options');
  },
  async getOrganizations(): Promise<ApiResponse<OrganizationDto[]>> {
    return isMockMode ? (await import('./mockApi')).mockApi.getOrganizations()
      : request<OrganizationDto[]>('/api/organizations');
  },
  async saveOrganization(id: string | null, body: OrganizationRequest): Promise<ApiResponse<OrganizationDto>> {
    return isMockMode ? (await import('./mockApi')).mockApi.saveOrganization(id, body)
      : request<OrganizationDto>(id ? `/api/organizations/${encodeURIComponent(id)}` : '/api/organizations',
        { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
  },
  async setOrganizationStatus(node: OrganizationDto, isEnabled: boolean): Promise<ApiResponse<OrganizationDto>> {
    return isMockMode ? (await import('./mockApi')).mockApi.setOrganizationStatus(node, isEnabled)
      : request<OrganizationDto>(`/api/organizations/${encodeURIComponent(node.id)}/status`,
        { method: 'PUT', body: JSON.stringify({ isEnabled, concurrencyStamp: node.concurrencyStamp }) });
  },
  async deleteOrganization(node: OrganizationDto): Promise<ApiResponse<unknown>> {
    return isMockMode ? (await import('./mockApi')).mockApi.deleteOrganization(node)
      : request<unknown>(`/api/organizations/${encodeURIComponent(node.id)}?concurrencyStamp=${encodeURIComponent(node.concurrencyStamp)}`, { method: 'DELETE' });
  },
  async getOrganizationTypes(): Promise<ApiResponse<OrganizationTypeDto[]>> {
    return isMockMode ? (await import('./mockApi')).mockApi.getOrganizationTypes()
      : request<OrganizationTypeDto[]>('/api/organization-types');
  },
  async saveOrganizationType(body: OrganizationTypeDto, create: boolean): Promise<ApiResponse<unknown>> {
    return isMockMode ? (await import('./mockApi')).mockApi.saveOrganizationType(body, create)
      : request<unknown>(create ? '/api/organization-types' : `/api/organization-types/${encodeURIComponent(body.code)}`,
        { method: create ? 'POST' : 'PUT', body: JSON.stringify(body) });
  },
  async deleteOrganizationType(code: string): Promise<ApiResponse<unknown>> {
    return isMockMode ? (await import('./mockApi')).mockApi.deleteOrganizationType(code)
      : request<unknown>(`/api/organization-types/${encodeURIComponent(code)}`, { method: 'DELETE' });
  },
  async transferUser(id: string, organizationId: string, concurrencyStamp: string): Promise<ApiResponse<UserDto>> {
    return isMockMode ? (await import('./mockApi')).mockApi.transferUser(id, organizationId, concurrencyStamp)
      : request<UserDto>(`/api/users/${encodeURIComponent(id)}/organization`,
        { method: 'PUT', body: JSON.stringify({ organizationId, concurrencyStamp }) });
  },
  async getOrganizationScopes(subject: 'roles' | 'users', id: string): Promise<ApiResponse<OrganizationScopeSettings>> {
    return isMockMode ? (await import('./mockApi')).mockApi.getOrganizationScopes(subject, id)
      : request<OrganizationScopeSettings>(`/api/${subject}/${encodeURIComponent(id)}/organization-scopes`);
  },
  async saveOrganizationScopes(subject: 'roles' | 'users', id: string, body: OrganizationScopeSettings): Promise<ApiResponse<OrganizationScopeSettings>> {
    return isMockMode ? (await import('./mockApi')).mockApi.saveOrganizationScopes(subject, id, body)
      : request<OrganizationScopeSettings>(`/api/${subject}/${encodeURIComponent(id)}/organization-scopes`, { method: 'PUT', body: JSON.stringify(body) });
  },
  async getSystemPolicySettings(): Promise<ApiResponse<SystemPolicySettings>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getSystemPolicySettings()
      : request<SystemPolicySettings>('/api/system-policy/settings');
  },

  async updateSystemPolicySettings(settings: SystemPolicySettings): Promise<ApiResponse<SystemPolicySettings>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateSystemPolicySettings(settings)
      : request<SystemPolicySettings>('/api/system-policy/settings', { method: 'PUT', body: JSON.stringify(settings) });
  },

  async login(requestBody: LoginRequest): Promise<ApiResponse<LoginResponse>> {
    const result = isMockMode
      ? (await import('./mockApi')).mockApi.login(requestBody)
      : await request<LoginResponse>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(requestBody),
        }, false);

    if (result.code !== 0) {
      if (isMockMode && result.code === 503) {
        maintenanceActive = true;
        window.dispatchEvent(new Event(systemMaintenanceEvent));
        throw new ApiError(result.msg, 503, true);
      }
      throw new Error(result.msg || '登录失败');
    }
    if (result.code === 0) acceptLoginResponse(result.data);
    return result;
  },

  async loginTwoFactor(challengeToken: string, code: string): Promise<ApiResponse<LoginResponse>> {
    const result = isMockMode
      ? (await import('./mockApi')).mockApi.loginTwoFactor(challengeToken, code)
      : await request<LoginResponse>('/api/auth/login/two-factor', {
          method: 'POST',
          body: JSON.stringify({ challengeToken, code }),
        }, false);
    if (result.code !== 0) throw new Error(result.msg || '双因素验证失败');
    acceptLoginResponse(result.data);
    return result;
  },

  async recoverAccount(challengeToken: string, recoveryCode: string): Promise<ApiResponse<RecoveryLoginResult>> {
    const result = isMockMode
      ? (await import('./mockApi')).mockApi.recoverAccount(challengeToken, recoveryCode)
      : await request<RecoveryLoginResult>('/api/auth/recovery', {
          method: 'POST', body: JSON.stringify({ challengeToken, recoveryCode }),
        }, false);
    if (result.code !== 0) throw new Error(result.msg || '恢复验证失败');
    acceptLoginResponse(result.data.login);
    sessionStorage.setItem(recoveryGrantKey, JSON.stringify({
      token: result.data.recoveryToken,
      validUntilUtc: result.data.validUntilUtc,
    }));
    return result;
  },

  async beginRequiredTwoFactorSetup(challengeToken: string): Promise<ApiResponse<TwoFactorSetup>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.beginRequiredTwoFactorSetup(challengeToken)
      : request<TwoFactorSetup>('/api/auth/login/two-factor/setup', {
          method: 'POST', body: JSON.stringify({ challengeToken }),
        }, false);
  },

  async completeRequiredTwoFactorSetup(challengeToken: string, code: string): Promise<ApiResponse<TwoFactorSetupCompletion>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.completeRequiredTwoFactorSetup(challengeToken, code)
      : request<TwoFactorSetupCompletion>('/api/auth/login/two-factor/setup/verify', {
          method: 'POST', body: JSON.stringify({ challengeToken, code }),
        }, false);
  },

  async getTwoFactorStatus(): Promise<ApiResponse<TwoFactorStatus>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getTwoFactorStatus()
      : request<TwoFactorStatus>('/api/auth/two-factor');
  },

  async beginTwoFactorSetup(): Promise<ApiResponse<TwoFactorSetup>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.beginTwoFactorSetup()
      : request<TwoFactorSetup>('/api/auth/two-factor/setup', {
          method: 'POST', body: JSON.stringify({}),
        });
  },

  async completeTwoFactorSetup(code: string): Promise<ApiResponse<TwoFactorSetupCompletion>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.completeTwoFactorSetup(code)
      : request<TwoFactorSetupCompletion>('/api/auth/two-factor/setup/verify', {
          method: 'POST', body: JSON.stringify({ code }),
        });
  },

  async verifySecurityWithTotp(code: string): Promise<ApiResponse<TwoFactorVerification>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.verifyTwoFactor(code)
      : request<TwoFactorVerification>('/api/auth/security-verification/totp', {
          method: 'POST', body: JSON.stringify({ code }),
        });
  },

  async disableTwoFactor(): Promise<ApiResponse<object>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.disableTwoFactor()
      : request<object>('/api/auth/two-factor/disable', { method: 'POST', body: JSON.stringify({}) });
  },

  async regenerateTwoFactorRecoveryCodes(): Promise<ApiResponse<TwoFactorSetupCompletion>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.regenerateTwoFactorRecoveryCodes()
      : request<TwoFactorSetupCompletion>('/api/auth/recovery-codes', { method: 'POST', body: JSON.stringify({}) });
  },

  async getPasskeys(): Promise<ApiResponse<PasskeyItem[]>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getPasskeys()
      : request<PasskeyItem[]>('/api/auth/passkeys');
  },

  async createPasskeyRegistrationOptions(authenticatorType: PasskeyItem['type']): Promise<ApiResponse<PasskeyRegistrationOptions>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.createPasskeyRegistrationOptions(authenticatorType)
      : request<PasskeyRegistrationOptions>('/api/auth/passkeys/registration/options', {
          method: 'POST', body: JSON.stringify({ authenticatorType }),
        });
  },

  async completePasskeyRegistration(requestBody: CompletePasskeyRegistration): Promise<ApiResponse<PasskeyRegistrationResult>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.completePasskeyRegistration(requestBody)
      : request<PasskeyRegistrationResult>('/api/auth/passkeys/registration/complete', {
          method: 'POST', body: JSON.stringify(requestBody),
        });
  },

  async renamePasskey(id: string, name: string): Promise<ApiResponse<PasskeyItem>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.renamePasskey(id, name)
      : request<PasskeyItem>(`/api/auth/passkeys/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) });
  },

  async deletePasskey(id: string): Promise<ApiResponse<object>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.deletePasskey(id)
      : request<object>(`/api/auth/passkeys/${id}`, { method: 'DELETE' });
  },

  async createPasskeyManagementOptions(): Promise<ApiResponse<PasskeyAssertionOptions>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.createPasskeyManagementOptions()
      : request<PasskeyAssertionOptions>('/api/auth/passkeys/management/options', {
          method: 'POST', body: JSON.stringify({}),
        });
  },

  async completePasskeyManagement(challengeToken: string, response: import('@simplewebauthn/browser').AuthenticationResponseJSON): Promise<ApiResponse<TwoFactorVerification>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.completePasskeyManagement(challengeToken, response)
      : request<TwoFactorVerification>('/api/auth/passkeys/management/complete', {
          method: 'POST', body: JSON.stringify({ challengeToken, response }),
        });
  },

  async createPasskeyAssertionOptions(loginChallengeToken?: string): Promise<ApiResponse<PasskeyAssertionOptions>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.createPasskeyAssertionOptions(loginChallengeToken)
      : request<PasskeyAssertionOptions>('/api/auth/passkeys/assertion/options', {
          method: 'POST', body: JSON.stringify({ loginChallengeToken }),
        }, false);
  },

  async completePasskeyAssertion(requestBody: CompletePasskeyAssertion): Promise<ApiResponse<LoginResponse>> {
    const result = isMockMode
      ? (await import('./mockApi')).mockApi.completePasskeyAssertion(requestBody)
      : await request<LoginResponse>('/api/auth/passkeys/assertion/complete', {
          method: 'POST', body: JSON.stringify(requestBody),
        }, false);
    if (result.code !== 0) throw new Error(result.msg || 'Passkey 验证失败');
    acceptLoginResponse(result.data);
    return result;
  },

  async queryUsers(params?: UserQueryParameters): Promise<ApiResponse<PagedResponse<UserDto>>> {
    if (isMockMode) {
      return (await import('./mockApi')).mockApi.queryUsers(params);
    }
    const pageIndex = params?.pageIndex ?? 1;
    const pageSize = params?.pageSize ?? 100;
    const query = new URLSearchParams();
    if (params?.organizationId) query.set('organizationId', params.organizationId);
    query.set('pageIndex', String(pageIndex));
    query.set('pageSize', String(pageSize));
    if (params?.userName) query.set('userName', params.userName);
    if (params?.keyword) query.set('keyword', params.keyword);
    if (params?.roleId !== undefined && params.roleId !== 'all') query.set('roleId', String(params.roleId));
    if (params?.isEnabled !== undefined) query.set('isEnabled', String(params.isEnabled));
    return request<PagedResponse<UserDto>>(`/api/users?${query.toString()}`);
  },

  async getUser(id: string): Promise<ApiResponse<UserDto>> {
    const response = isMockMode
      ? (await import('./mockApi')).mockApi.getUser(id)
      : await request<UserDto>(`/api/users/${encodeURIComponent(id)}`);
    if (response.code !== 0) throw new Error(response.msg || '用户资料加载失败');
    return response;
  },

  async getProfile(): Promise<ApiResponse<UserDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getProfile()
      : request<UserDto>('/api/auth/profile');
  },

  async queryAuthAuditLogs(params?: AuthAuditLogQueryParameters): Promise<ApiResponse<PagedResponse<AuthAuditLogItem>>> {
    if (isMockMode) {
      return (await import('./mockApi')).mockApi.queryAuthAuditLogs(params);
    }
    const query = new URLSearchParams();
    query.set('pageIndex', String(params?.pageIndex ?? 1));
    query.set('pageSize', String(params?.pageSize ?? 20));
    if (params?.keyword) query.set('keyword', params.keyword);
    if (params?.action) query.set('action', params.action);
    if (params?.outcome) query.set('outcome', params.outcome);
    if (params?.actorUserId) query.set('actorUserId', params.actorUserId);
    if (params?.correlationId) query.set('correlationId', params.correlationId);
    if (params?.startedAtUtc) query.set('startedAtUtc', params.startedAtUtc);
    if (params?.endedAtUtc) query.set('endedAtUtc', params.endedAtUtc);
    return request<PagedResponse<AuthAuditLogItem>>(`/api/auth-audit-logs?${query.toString()}`);
  },

  async updateProfile(requestBody: UpdateProfileRequest): Promise<ApiResponse<UserDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateProfile(requestBody)
      : request<UserDto>('/api/auth/profile', { method: 'PUT', body: JSON.stringify(requestBody) });
  },

  async queryRoles(): Promise<ApiResponse<PagedResponse<RoleDto>>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.queryRoles()
      : request<PagedResponse<RoleDto>>('/api/roles?pageIndex=1&pageSize=100');
  },

  async getResources(): Promise<ApiResponse<ResourceDto[]>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getResources()
      : request<ResourceDto[]>('/api/permissions/resources');
  },

  async getAuthSecuritySettings(): Promise<ApiResponse<AuthSecuritySettings>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getAuthSecuritySettings()
      : request<AuthSecuritySettings>('/api/auth-security/settings');
  },

  async updateAuthSecuritySettings(requestBody: AuthSecuritySettings): Promise<ApiResponse<AuthSecuritySettings>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateAuthSecuritySettings(requestBody)
      : request<AuthSecuritySettings>('/api/auth-security/settings', {
          method: 'PUT',
          body: JSON.stringify(requestBody),
        });
  },

  async getAuthIpBans(): Promise<ApiResponse<AuthIpBanInfo[]>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.getAuthIpBans()
      : request<AuthIpBanInfo[]>('/api/auth-security/ip-bans');
  },

  async banAuthIp(requestBody: BanIpRequest): Promise<ApiResponse<AuthIpBanInfo>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.banAuthIp(requestBody)
      : request<AuthIpBanInfo>('/api/auth-security/ip-bans', {
          method: 'POST',
          body: JSON.stringify(requestBody),
        });
  },

  async unbanAuthIp(id: number): Promise<ApiResponse<object>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.unbanAuthIp(id)
      : request<object>(`/api/auth-security/ip-bans/${id}`, { method: 'DELETE' });
  },

  async clearAuthIpBans(): Promise<ApiResponse<number>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.clearAuthIpBans()
      : request<number>('/api/auth-security/ip-bans', { method: 'DELETE' });
  },

  async createUser(requestBody: CreateUserRequest): Promise<ApiResponse<UserDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.createUser(requestBody)
      : request<UserDto>('/api/users', { method: 'POST', body: JSON.stringify(requestBody) });
  },

  async updateUser(id: string, requestBody: UpdateUserRequest): Promise<ApiResponse<UserDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateUser(id, requestBody)
      : request<UserDto>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(requestBody) });
  },

  async updateUserStatus(id: string, requestBody: UpdateUserStatusRequest): Promise<ApiResponse<UserDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateUserStatus(id, requestBody)
      : request<UserDto>(`/api/users/${id}/status`, { method: 'PUT', body: JSON.stringify(requestBody) });
  },

  async updateUserAuthorization(id: string, requestBody: UpdateUserAuthorizationRequest): Promise<ApiResponse<UserDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateUserAuthorization(id, requestBody)
      : request<UserDto>(`/api/users/${id}/authorization`, { method: 'PUT', body: JSON.stringify(requestBody) });
  },

  async deleteUser(id: string): Promise<ApiResponse<object>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.deleteUser(id)
      : request<object>(`/api/users/${id}`, { method: 'DELETE' });
  },

  changeOwnPassword(newPassword: string, currentPassword: string): Promise<ApiResponse<object>> {
    return request<object>('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword, currentPassword }),
    });
  },

  async resetPassword(id: string, newPassword: string, currentPassword: string): Promise<ApiResponse<object>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.resetPassword(id)
      : request<object>(`/api/users/${id}/password`, {
          method: 'PUT',
          body: JSON.stringify({ newPassword, currentPassword }),
        });
  },

  async resetUserTwoFactor(id: string): Promise<ApiResponse<AdminTwoFactorResetResult>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.resetUserTwoFactor(id)
      : request<AdminTwoFactorResetResult>(`/api/users/${id}/two-factor/reset`, { method: 'POST', body: JSON.stringify({}) });
  },

  async createRole(requestBody: CreateRoleRequest): Promise<ApiResponse<RoleDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.createRole(requestBody)
      : request<RoleDto>('/api/roles', { method: 'POST', body: JSON.stringify(requestBody) });
  },

  async updateRole(id: string, requestBody: UpdateRoleRequest): Promise<ApiResponse<RoleDto>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.updateRole(id, requestBody)
      : request<RoleDto>(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(requestBody) });
  },

  async deleteRole(id: string): Promise<ApiResponse<object>> {
    return isMockMode
      ? (await import('./mockApi')).mockApi.deleteRole(id)
      : request<object>(`/api/roles/${id}`, { method: 'DELETE' });
  },
};
