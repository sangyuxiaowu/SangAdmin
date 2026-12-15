import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser';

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

export interface AuthAuditLogQueryParameters {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
  action?: string;
  outcome?: string;
  actorUserId?: string;
  correlationId?: string;
  startedAtUtc?: string;
  endedAtUtc?: string;
}

export interface AuthAuditLogItem {
  id: number;
  serviceName: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: string;
  actorUserId: string | null;
  actorUserName: string | null;
  clientIp: string | null;
  correlationId: string | null;
  traceId: string | null;
  summary: string | null;
  occurredAtUtc: string;
}

export interface LoginRequest {
  userName: string;
  password: string;
}

export interface ClientSystemPolicy {
  idleSessionTimeoutMinutes: number;
  minimumPasswordLength: number;
}

export interface SystemPolicySettings extends ClientSystemPolicy {
  apiRequestsPerMinute: number;
  auditLogPersistenceEnabled: boolean;
  auditLogRetentionDays: number;
  twoFactorEnabled: boolean;
  requireTwoFactorAuthentication: boolean;
  maintenanceMode: boolean;
}

export type TwoFactorMethod = 'totp' | 'passkey';

export interface LoginTwoFactorSummary {
  enabled: boolean;
  required: boolean;
  totpEnabled: boolean;
  passkeyCount: number;
  recoveryCodesRemaining: number;
}

export interface SystemMode {
  organizationEnabled: boolean;
  rootOrganizationId: string | null;
}

export interface LoginResponse {
  token?: string;
  expiration?: string;
  user?: UserDto;
  clientPolicy: ClientSystemPolicy;
  twoFactor: LoginTwoFactorSummary;
  systemMode?: SystemMode | null;
  requiresTwoFactor?: boolean;
  requiresTwoFactorSetup?: boolean;
  challengeToken?: string | null;
  availableTwoFactorMethods?: TwoFactorMethod[];
}

export interface PasskeyItem {
  id: string;
  name: string;
  type: 'platform' | 'security_key';
  credentialId: string;
  aaguid: string;
  createdAt: string;
  lastUsedAt: string | null;
  isBackupEligible: boolean;
  isBackedUp: boolean;
}

export interface PasskeyRegistrationOptions {
  challengeToken: string;
  options: PublicKeyCredentialCreationOptionsJSON;
}

export interface PasskeyRegistrationResult {
  credential: PasskeyItem;
  recoveryCodes: string[];
}

export interface PasskeyAssertionOptions {
  challengeToken: string;
  options: PublicKeyCredentialRequestOptionsJSON;
}

export interface CompletePasskeyRegistration {
  challengeToken: string;
  name: string;
  response: RegistrationResponseJSON;
}

export interface CompletePasskeyAssertion {
  challengeToken: string;
  loginChallengeToken?: string;
  response: AuthenticationResponseJSON;
}

export type SecurityVerificationMethod = 'totp' | 'passkey' | 'recovery';

export interface TwoFactorStatus {
  enabled: boolean;
  recoveryCodesRemaining: number;
  verifiedUntilUtc: string | null;
  verificationMethod: SecurityVerificationMethod | null;
  hasPasskeys: boolean;
}

export interface TwoFactorVerification {
  validUntilUtc: string;
  method: 'totp' | 'passkey';
}

export interface RecoveryLoginResult {
  login: LoginResponse;
  recoveryToken: string;
  validUntilUtc: string;
}

export interface TwoFactorSetup {
  sharedKey: string;
  authenticatorUri: string;
  account: string;
}

export interface TwoFactorSetupCompletion {
  recoveryCodes: string[];
}

export interface UserRoleDto {
  id: string;
  name: string;
  displayName: string;
}

export interface UserQueryParameters {
  userName?: string;
  keyword?: string;
  roleId?: string;
  organizationId?: string;
  isEnabled?: boolean;
  pageIndex?: number;
  pageSize?: number;
}

export interface AdminTwoFactorResetResult {
  passkeyCount: number;
  recoveryCodesRemaining: number;
}

export interface UserDto {
  id: string;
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
  organizationId: string | null;
  organizationName: string | null;
  concurrencyStamp: string;
  roles: UserRoleDto[];
  permissions: string[];
}

export interface RoleDto {
  id: string;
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
  organizationId?: string | null;
}

export interface OrganizationOption {
  id: string;
  code: string;
  name: string;
  isEffectivelyEnabled: boolean;
  isRoot: boolean;
}

export interface OrganizationAccessOptions {
  organizations: OrganizationOption[];
  permissions: Record<string, string[]>;
  globalPermissions: string[];
}

export interface OrganizationDto {
  id: string;
  code: string;
  name: string;
  typeCode: string;
  parentId: string | null;
  leaderUserId: string | null;
  sortOrder: number;
  description: string | null;
  isEnabled: boolean;
  isEffectivelyEnabled: boolean;
  isRoot: boolean;
  concurrencyStamp: string;
  memberCount: number;
  children: OrganizationDto[];
}

export interface OrganizationTypeDto {
  code: string;
  name: string;
  isEnabled: boolean;
}

export interface OrganizationRequest {
  code: string;
  name: string;
  typeCode: string;
  parentId: string | null;
  leaderUserId: string | null;
  sortOrder: number;
  description: string | null;
  concurrencyStamp?: string;
}

export interface OrganizationScopeAssignment {
  permissionCode: string;
  scope: 1 | 2 | 3 | 4;
  organizationIds: string[];
}

export interface OrganizationScopeSettings {
  concurrencyStamp: string;
  assignments: OrganizationScopeAssignment[];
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
