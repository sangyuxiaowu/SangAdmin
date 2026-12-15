import React, { createContext, useContext, useState, useEffect } from 'react';
import type { AuthenticationResponseJSON } from '@simplewebauthn/browser';
import type { User, PermissionCode, ActivityLog } from '../types';
import { usePermissions } from './PermissionContext';
import { useModal } from './ModalContext';
import { MOCK_ACTIVITY_LOGS } from '$mock';
import { api, authSessionExpiredEvent, systemMaintenanceEvent, clearAccessToken, getAccessToken } from '../api/client';
import type { ClientSystemPolicy, LoginResponse, SystemMode, TwoFactorMethod, UserDto } from '../api/contracts';
import { readClientPolicy, readSystemMode } from '../api/sessionPolicy';
import { useIdleSessionLock } from './useIdleSessionLock';
import { DEFAULT_AVATAR } from '../utils';
import { FEATURE_CONFIG } from '../config/features';

interface AuthContextType {
  currentUser: User | null;
  isAuthenticated: boolean;
  twoFactorEnabled: boolean;
  clientPolicy: ClientSystemPolicy | null;
  systemMode: SystemMode | null;
  isLocked: boolean;
  maintenanceMode: boolean;
  loginError: string;
  twoFactorChallenge: { token: string; setupRequired: boolean; availableMethods: TwoFactorMethod[] } | null;
  login: (username: string, password: string) => Promise<boolean>;
  completeTwoFactorLogin: (code: string) => Promise<boolean>;
  completePasskeyLogin: (challengeToken: string, response: AuthenticationResponseJSON) => Promise<boolean>;
  completeRecoveryLogin: (recoveryCode: string) => Promise<boolean>;
  cancelTwoFactorChallenge: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => void;
  switchDemoUser: (userId: string) => void;
  hasPermission: (permissionCode: PermissionCode) => boolean;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  activityLogs: ActivityLog[];
  addActivityLog: (action: string, target: string, type?: ActivityLog['type']) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { users, roles, getUserEffectivePermissions, updateUser } = usePermissions();
  const { showAlert } = useModal();

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentPermissions, setCurrentPermissions] = useState<string[]>([]);
  const [clientPolicy, setClientPolicy] = useState<ClientSystemPolicy | null>(null);
  const [systemMode, setSystemMode] = useState<SystemMode | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<AuthContextType['twoFactorChallenge']>(null);
  const { isLocked, resetLock } = useIdleSessionLock(currentUser?.id, clientPolicy?.idleSessionTimeoutMinutes);

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('sang_logs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return MOCK_ACTIVITY_LOGS;
  });

  useEffect(() => {
    const handleSessionExpired = () => {
      setCurrentUser(null);
      setCurrentPermissions([]);
      setClientPolicy(null);
      setSystemMode(null);
      showAlert({
        title: '会话已失效',
        message: '登录会话已过期，请重新登录。',
        type: 'warning',
        confirmText: '重新登录',
      });
    };

    window.addEventListener(authSessionExpiredEvent, handleSessionExpired);
    return () => window.removeEventListener(authSessionExpiredEvent, handleSessionExpired);
  }, [showAlert]);

  useEffect(() => {
    const handleMaintenance = () => setMaintenanceMode(true);
    window.addEventListener(systemMaintenanceEvent, handleMaintenance);
    return () => window.removeEventListener(systemMaintenanceEvent, handleMaintenance);
  }, []);

  const applyCurrentUser = (user: UserDto) => {
    const userRoles = Array.isArray(user.roles) ? user.roles : [];
    const matchingRoles = roles.filter(r =>
      userRoles.some(role => String(role.id) === r.id || role.name === r.code)
    );
    const roleIds = userRoles.map(role => String(role.id));
    const roleNames = userRoles.map(role => role.displayName);
    const primaryRole = matchingRoles[0];
    const effectivePermissions = (Array.isArray(user.permissions) ? user.permissions : []) as PermissionCode[];

    let mappedUser: User;
    setCurrentUser(previousUser => {
      mappedUser = {
        id: String(user.id),
        username: user.userName,
        name: user.nickname || user.userName,
        email: user.email,
        emailConfirmed: user.emailConfirmed,
        avatar: previousUser?.avatar || DEFAULT_AVATAR,
        phone: user.phoneNumber ?? '',
        phoneNumberConfirmed: user.phoneNumberConfirmed,
        department: user.organizationName ?? '',
        position: '',
        organizationId: user.organizationId,
        organizationName: user.organizationName,
        concurrencyStamp: user.concurrencyStamp,
        roleId: roleIds[0] || primaryRole?.id || '',
        roleName: roleNames.join('、'),
        roleIds,
        roleNames,
        directPermissions: previousUser?.directPermissions ?? [],
        isAdministrator: Boolean(user.isAdministrator || matchingRoles.some(r => r.isAdministrator)),
        status: user.isEnabled ? 'active' : 'suspended',
        lastLogin: user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : '-',
        createdAt: previousUser?.createdAt || '',
        bio: user.bio ?? '',
      };
      return mappedUser;
    });

    setCurrentPermissions(effectivePermissions);

    updateUser(String(user.id), {
      name: user.nickname || user.userName,
      email: user.email,
      emailConfirmed: user.emailConfirmed,
      phone: user.phoneNumber ?? '',
      phoneNumberConfirmed: user.phoneNumberConfirmed,
      bio: user.bio ?? '',
      roleIds: roleIds.length > 0 ? roleIds : undefined,
      roleNames: roleNames.length > 0 ? roleNames : undefined,
    });
  };

  const acceptAuthenticatedLogin = (data: LoginResponse) => {
    if (!data.user) throw new Error('登录响应缺少用户信息，请重新登录。');
    if (!data.systemMode) throw new Error('登录响应缺少系统模式，请重新登录。');
    setTwoFactorChallenge(null);
    setClientPolicy(data.clientPolicy);
    setSystemMode(data.systemMode);
    resetLock();
    setMaintenanceMode(false);
    applyCurrentUser(data.user);
  };

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    void api.getProfile()
      .then(response => {
        if (getAccessToken() !== token) return;
        const policy = readClientPolicy(response.data.id);
        const mode = readSystemMode(response.data.id);
        if (!policy) throw new Error('请重新登录以获取客户端策略。');
        if (!mode) throw new Error('请重新登录以获取系统模式。');
        setClientPolicy(policy);
        setSystemMode(mode);
        applyCurrentUser(response.data);
      })
      .catch(error => {
        if (getAccessToken() !== token) return;
        clearAccessToken();
        setLoginError(error instanceof Error ? error.message : '请重新登录');
      });
  }, []);

  useEffect(() => {
    localStorage.setItem('sang_logs', JSON.stringify(activityLogs));
  }, [activityLogs]);

  const isAuthenticated = !!currentUser && currentUser.status === 'active';

  const login = async (accountInput: string, password: string): Promise<boolean> => {
    setLoginError('');
    setTwoFactorChallenge(null);
    try {
      const result = await api.login({ userName: accountInput.trim(), password });
      if (result.data.requiresTwoFactor || result.data.requiresTwoFactorSetup) {
        if (!result.data.challengeToken) throw new Error('登录挑战无效，请重新登录。');
        setTwoFactorChallenge({
          token: result.data.challengeToken,
          setupRequired: Boolean(result.data.requiresTwoFactorSetup),
          availableMethods: result.data.availableTwoFactorMethods ?? [],
        });
        return true;
      }
      acceptAuthenticatedLogin(result.data);
      return true;
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : '登录失败');
      return false;
    }
  };

  const completeTwoFactorLogin = async (code: string): Promise<boolean> => {
    if (!twoFactorChallenge || twoFactorChallenge.setupRequired) return false;
    setLoginError('');
    try {
      const result = await api.loginTwoFactor(twoFactorChallenge.token, code);
      acceptAuthenticatedLogin(result.data);
      return true;
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : '双因素验证失败');
      return false;
    }
  };

  const completePasskeyLogin = async (
    challengeToken: string,
    response: AuthenticationResponseJSON,
  ): Promise<boolean> => {
    setLoginError('');
    try {
      const result = await api.completePasskeyAssertion({
        challengeToken,
        loginChallengeToken: twoFactorChallenge && !twoFactorChallenge.setupRequired
          ? twoFactorChallenge.token
          : undefined,
        response,
      });
      acceptAuthenticatedLogin(result.data);
      return true;
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Passkey 验证失败');
      return false;
    }
  };

  const completeRecoveryLogin = async (recoveryCode: string): Promise<boolean> => {
    if (!twoFactorChallenge || twoFactorChallenge.setupRequired) return false;
    setLoginError('');
    try {
      const result = await api.recoverAccount(twoFactorChallenge.token, recoveryCode);
      acceptAuthenticatedLogin(result.data.login);
      return true;
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : '恢复验证失败');
      return false;
    }
  };

  const cancelTwoFactorChallenge = () => {
    setTwoFactorChallenge(null);
    setLoginError('');
  };

  const logout = () => {
    if (currentUser) {
      addActivityLog('用户退出', `用户【${currentUser.name}】已安全退出系统`, 'info');
    }
    clearAccessToken();
    setCurrentUser(null);
    setCurrentPermissions([]);
    setClientPolicy(null);
    setSystemMode(null);
    resetLock();
    setLoginError('');
    setTwoFactorChallenge(null);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!currentUser) throw new Error('当前用户不存在');
    await api.changeOwnPassword(newPassword, currentPassword);
    addActivityLog('修改密码', '完成了个人账户登录安全密钥更新', 'success');
    clearAccessToken();
    setCurrentUser(null);
    setCurrentPermissions([]);
    setClientPolicy(null);
    setSystemMode(null);
    showAlert({
      title: '密码修改成功',
      message: '登录凭据已更新，请使用新密码重新登录。',
      type: 'success',
      confirmText: '重新登录',
    });
  };

  const switchDemoUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (user) {
      setCurrentUser(user);
      const effectivePerms = getUserEffectivePermissions(user);
      setCurrentPermissions(effectivePerms);
      const roleDisplay = user.roleNames && user.roleNames.length > 0 ? user.roleNames.join('、') : (user.roleName || '');
      addActivityLog('切换视角', `已快速切换身份至【${user.name}】(${roleDisplay})`, 'info');
    }
  };

  const hasPermission = (permissionCode: PermissionCode): boolean => {
    if (!currentUser || currentUser.status !== 'active') return false;

    return currentUser.isAdministrator
      || currentPermissions.includes('*')
      || currentPermissions.includes(permissionCode);
  };

  const updateProfile = async (updates: Partial<User>) => {
    if (!currentUser) throw new Error('当前用户不存在');
    const response = await api.updateProfile({
      nickname: updates.name ?? currentUser.name,
      email: updates.email ?? currentUser.email,
      phoneNumber: (updates.phone ?? currentUser.phone).trim() || null,
      bio: updates.bio ?? currentUser.bio ?? null,
    });
    applyCurrentUser(response.data);
    addActivityLog('信息维护', `用户【${currentUser.name}】修改了个人资料`, 'info');
  };

  const addActivityLog = (action: string, target: string, type: ActivityLog['type'] = 'info') => {
    if (!currentUser) return;
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const newLog: ActivityLog = {
      id: `log-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userAvatar: currentUser.avatar,
      action,
      target,
      timestamp: now,
      type,
      ip: '127.0.0.1'
    };
    setActivityLogs(prev => [newLog, ...prev.slice(0, 49)]); // keep last 50
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated,
        twoFactorEnabled: FEATURE_CONFIG.enableTwoFactor,
        clientPolicy,
        systemMode,
        isLocked,
        maintenanceMode,
        loginError,
        twoFactorChallenge,
        login,
        completeTwoFactorLogin,
        completePasskeyLogin,
        completeRecoveryLogin,
        cancelTwoFactorChallenge,
        changePassword,
        logout,
        switchDemoUser,
        hasPermission,
        updateProfile,
        activityLogs,
        addActivityLog
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
