/**
 * 系统特性开关与环境变量配置
 * 支持根据 .env / .env.example 中的环境变量动态开启/关闭功能
 */

function parseBool(value: unknown, defaultValue: boolean): boolean {
  if (value === undefined || value === null || value === '') return defaultValue;
  const str = String(value).trim().toLowerCase();
  return str === 'true' || str === '1';
}

export interface FeatureConfig {
  /** 是否支持单用户多角色分配 (VITE_ENABLE_MULTI_ROLE) */
  enableMultiRole: boolean;
  /** 是否支持用户直接权限设置 (VITE_ENABLE_USER_DIRECT_PERMISSIONS) */
  enableUserDirectPermissions: boolean;
  /** 是否展示 2FA、Passkey、恢复码与应急恢复功能 (VITE_ENABLE_TWO_FACTOR) */
  enableTwoFactor: boolean;
  /** 原生环境变量快照 */
  env: {
    multiRole: boolean;
    userDirectPermissions: boolean;
    twoFactor: boolean;
  };
}

export const getFeatureConfig = (): FeatureConfig => {
  const envMultiRole = parseBool(import.meta.env.VITE_ENABLE_MULTI_ROLE, true);
  const envDirectPerm = parseBool(import.meta.env.VITE_ENABLE_USER_DIRECT_PERMISSIONS, true);
  const envTwoFactor = parseBool(import.meta.env.VITE_ENABLE_TWO_FACTOR, true);

  const overrideMultiRole = import.meta.env.PROD ? null : localStorage.getItem('sang_feature_multi_role');
  const overrideDirectPerm = import.meta.env.PROD ? null : localStorage.getItem('sang_feature_direct_permissions');

  const enableMultiRole = overrideMultiRole !== null ? overrideMultiRole === 'true' : envMultiRole;
  const enableUserDirectPermissions = overrideDirectPerm !== null ? overrideDirectPerm === 'true' : envDirectPerm;

  return {
    enableMultiRole,
    enableUserDirectPermissions,
    enableTwoFactor: envTwoFactor,
    env: {
      multiRole: envMultiRole,
      userDirectPermissions: envDirectPerm,
      twoFactor: envTwoFactor,
    },
  };
};

export const setFeatureOverride = (key: 'multiRole' | 'directPermissions', value: boolean | null) => {
  if (import.meta.env.PROD) return;

  const storageKey = key === 'multiRole' ? 'sang_feature_multi_role' : 'sang_feature_direct_permissions';
  if (value === null) {
    localStorage.removeItem(storageKey);
  } else {
    localStorage.setItem(storageKey, String(value));
  }
  // 触发全局事件通知组件更新
  window.dispatchEvent(new CustomEvent('feature-config-changed'));
};

export const FEATURE_CONFIG = getFeatureConfig();
