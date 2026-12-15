import type { ClientSystemPolicy, SystemMode } from './contracts';

const key = 'sang_client_policy';

export const isClientPolicy = (value: unknown): value is ClientSystemPolicy => {
  if (!value || typeof value !== 'object') return false;
  const policy = value as Partial<ClientSystemPolicy>;
  return Number.isInteger(policy.idleSessionTimeoutMinutes) && Number.isInteger(policy.minimumPasswordLength)
    && Number(policy.idleSessionTimeoutMinutes) >= 1 && Number(policy.idleSessionTimeoutMinutes) <= 1440
    && Number(policy.minimumPasswordLength) >= 8 && Number(policy.minimumPasswordLength) <= 128;
};

export const isSystemMode = (value: unknown): value is SystemMode => {
  if (!value || typeof value !== 'object') return false;
  const mode = value as Partial<SystemMode>;
  return mode.organizationEnabled === false
    ? mode.rootOrganizationId === null
    : mode.organizationEnabled === true && typeof mode.rootOrganizationId === 'string' && mode.rootOrganizationId.trim().length > 0;
};

export const saveClientPolicy = (userId: string, policy: ClientSystemPolicy, systemMode: SystemMode) => {
  localStorage.setItem(key, JSON.stringify({ userId, policy: {
    idleSessionTimeoutMinutes: policy.idleSessionTimeoutMinutes,
    minimumPasswordLength: policy.minimumPasswordLength,
  }, systemMode: {
    organizationEnabled: systemMode.organizationEnabled,
    rootOrganizationId: systemMode.rootOrganizationId,
  } }));
};

export const readClientPolicy = (userId: string): ClientSystemPolicy | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    return saved?.userId === userId && isClientPolicy(saved.policy) ? saved.policy : null;
  } catch {
    return null;
  }
};

export const clearClientPolicy = () => localStorage.removeItem(key);

export const readSystemMode = (userId: string): SystemMode | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    return saved?.userId === userId && isSystemMode(saved.systemMode) ? saved.systemMode : null;
  } catch {
    return null;
  }
};