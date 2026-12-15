import React, { createContext, useContext, useState } from 'react';
import type { Role, User, PermissionCode, PermissionNode } from '../types';
import { DEFAULT_ROLES, DEFAULT_USERS, ALL_PERMISSIONS } from '$mock';
import { api, getAccessToken } from '../api/client';
import type { ResourceActionDto, ResourceDto, RoleDto, UserDto, UserQueryParameters } from '../api/contracts';
import { DEFAULT_AVATAR } from '../utils';
import { getFeatureConfig } from '../config/features';

interface PermissionContextType {
  roles: Role[];
  users: User[];
  totalUserCount: number;
  isAllUsersLoaded: boolean;
  allPermissions: PermissionNode[];
  addRole: (role: Omit<Role, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateRole: (id: string, updates: Partial<Role>) => void;
  deleteRole: (id: string) => boolean;
  updateRolePermissions: (roleId: string, permissions: PermissionCode[]) => void;
  saveRole: (role: Role) => Promise<void>;
  saveRoles: (roles: Role[]) => Promise<void>;
  addUser: (user: Omit<User, 'id' | 'createdAt' | 'lastLogin'>) => void;
  createUser: (user: Omit<User, 'id' | 'createdAt' | 'lastLogin'>, password: string, assignRole: boolean) => Promise<void>;
  updateUser: (id: string, updates: Partial<User>) => void;
  saveUser: (user: User) => Promise<void>;
  saveUserAuthorization: (user: User) => Promise<void>;
  saveUserStatus: (user: User) => Promise<void>;
  deleteUser: (id: string) => void;
  removeUser: (id: string) => Promise<void>;
  resetUserPassword: (id: string, password: string, currentPassword: string) => Promise<void>;
  resetUserTwoFactor: (id: string) => Promise<void>;
  getRoleById: (id: string) => Role | undefined;
  getRolePermissions: (roleId: string) => PermissionCode[];
  getUserEffectivePermissions: (user: User) => PermissionCode[];
  resetToDefaults: () => void;
  createRole: (name: string, permissions: PermissionCode[]) => Promise<void>;
  removeRole: (id: string) => Promise<void>;
  fetchUsers: (params: UserQueryParameters, loadedRoles?: Role[]) => Promise<{ users: User[]; total: number }>;
  reloadUsers: (loadedRoles?: Role[]) => Promise<User[]>;
  reloadRoles: () => Promise<Role[]>;
  reloadPermissions: () => Promise<PermissionNode[]>;
}

const PermissionContext = createContext<PermissionContextType | undefined>(undefined);

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isMockMode = import.meta.env.MODE === 'mock';
  const [roles, setRoles] = useState<Role[]>(isMockMode ? DEFAULT_ROLES : []);
  const [users, setUsers] = useState<User[]>(isMockMode ? DEFAULT_USERS : []);
  const [totalUserCount, setTotalUserCount] = useState<number>(isMockMode ? DEFAULT_USERS.length : 0);
  const [isAllUsersLoaded, setIsAllUsersLoaded] = useState<boolean>(true);
  const [allPermissions, setAllPermissions] = useState<PermissionNode[]>(isMockMode ? ALL_PERMISSIONS : []);

  const toRole = (role: RoleDto): Role => ({
    id: String(role.id),
    code: role.name,
    name: role.displayName,
    description: role.description ?? '',
    permissions: role.permissions as PermissionCode[],
    isAdministrator: role.isAdministrator,
    userCount: role.userCount,
    createdAt: role.createdAt.startsWith('0001-') ? '' : role.createdAt,
    updatedAt: role.updatedAt.startsWith('0001-') ? '' : role.updatedAt,
  });

  const toUser = (user: UserDto, loadedRoles: Role[]): User => {
    const userRoles = Array.isArray(user.roles) ? user.roles : [];
    const matchingRoles = loadedRoles.filter(item =>
      userRoles.some(role => String(role.id) === item.id || role.name === item.code)
    );
    const roleIds = userRoles.map(role => String(role.id));
    const roleNames = userRoles.map(role => role.displayName);
    const primaryRole = matchingRoles[0];
    const directPermissions = (Array.isArray(user.permissions) ? user.permissions : []) as PermissionCode[];

    const existingUser = users.find(u => u.id === String(user.id) || u.username === user.userName);

    return {
      id: String(user.id),
      username: user.userName,
      name: user.nickname || user.userName,
      email: user.email,
      emailConfirmed: user.emailConfirmed,
      avatar: existingUser?.avatar || DEFAULT_AVATAR,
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
      directPermissions,
      isAdministrator: Boolean(user.isAdministrator || matchingRoles.some(r => r.isAdministrator)),
      status: user.isEnabled ? 'active' : 'suspended',
      lastLogin: user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : '-',
      createdAt: existingUser?.createdAt || '',
      bio: user.bio ?? '',
    };
  };

  const toPermission = (resource: ResourceDto, action: ResourceActionDto): PermissionNode => ({
    code: action.permission as PermissionCode,
    name: action.actionName || action.permission,
    description: action.description,
    category: resource.resourceName as PermissionNode['category'],
  });

  const fetchUsers = async (
    params: UserQueryParameters,
    loadedRoles = roles
  ): Promise<{ users: User[]; total: number }> => {
    if (!getAccessToken()) return { users: [], total: 0 };
    const response = await api.queryUsers(params);
    const mapped = response.data.data.map(user => toUser(user, loadedRoles));
    return {
      users: mapped,
      total: response.data.count,
    };
  };

  const reloadUsers = async (loadedRoles = roles): Promise<User[]> => {
    if (!getAccessToken()) return [];

    const usersResponse = await api.queryUsers({ pageIndex: 1, pageSize: 100 });
    const total = usersResponse.data.count;
    const loadedUsers = usersResponse.data.data.map(user => toUser(user, loadedRoles));
    setUsers(loadedUsers);
    setTotalUserCount(total);
    setIsAllUsersLoaded(loadedUsers.length >= total);
    return loadedUsers;
  };

  const reloadRoles = async (): Promise<Role[]> => {
    if (!getAccessToken()) return [];

    const response = await api.queryRoles();
    const loadedRoles = response.data.data.map(toRole);
    setRoles(loadedRoles);
    return loadedRoles;
  };

  const reloadPermissions = async (): Promise<PermissionNode[]> => {
    if (!getAccessToken()) return [];

    const response = await api.getResources();
    const loadedPermissions = response.data.flatMap(resource =>
      resource.actions.map(action => toPermission(resource, action))
    );
    setAllPermissions(loadedPermissions);
    return loadedPermissions;
  };

  const addRole = (roleData: Omit<Role, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString().split('T')[0];
    const newRole: Role = {
      ...roleData,
      id: `role-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      userCount: 0
    };
    setRoles(prev => [...prev, newRole]);
  };

  const updateRole = (id: string, updates: Partial<Role>) => {
    const now = new Date().toISOString().split('T')[0];
    setRoles(prev =>
      prev.map(r => (r.id === id ? { ...r, ...updates, updatedAt: now } : r))
    );
  };

  const deleteRole = (id: string): boolean => {
    const roleToDelete = roles.find(r => r.id === id);
    if (roleToDelete?.isAdministrator) return false;
    const isUsed = users.some(u => u.roleId === id || (u.roleIds && u.roleIds.includes(id)));
    if (isUsed) return false;

    setRoles(prev => prev.filter(r => r.id !== id));
    return true;
  };

  const updateRolePermissions = (roleId: string, permissions: PermissionCode[]) => {
    const now = new Date().toISOString().split('T')[0];
    setRoles(prev =>
      prev.map(r => (r.id === roleId ? { ...r, permissions, updatedAt: now } : r))
    );
  };

  const saveRole = async (role: Role) => {
    await api.updateRole(role.id, {
      displayName: role.name,
      description: role.description,
      permissions: role.permissions,
    });
    await reloadRoles();
  };

  const saveRoles = async (changedRoles: Role[]) => {
    await Promise.all(changedRoles.map(role => api.updateRole(role.id, {
      displayName: role.name,
      description: role.description,
      permissions: role.permissions,
    })));
    await reloadRoles();
  };

  const addUser = (userData: Omit<User, 'id' | 'createdAt' | 'lastLogin'>) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const role = roles.find(r => r.id === userData.roleId);
    const newUser: User = {
      ...userData,
      id: `usr-${Date.now()}`,
      roleName: role ? role.name : '普通角色',
      createdAt: now.split(' ')[0],
      lastLogin: now
    };
    setUsers(prev => [newUser, ...prev]);
  };

  const createUser = async (
    userData: Omit<User, 'id' | 'createdAt' | 'lastLogin'>,
    password: string,
    assignRole: boolean
  ) => {
    const config = getFeatureConfig();
    const response = await api.createUser({
      userName: userData.username,
      nickname: userData.name,
      email: userData.email,
      phoneNumber: userData.phone.trim() || null,
      password,
      isEnabled: userData.status === 'active',
      organizationId: userData.organizationId || null,
    });

    if (assignRole) {
      let assignedRoleCodes: string[] = [];
      if (config.enableMultiRole && userData.roleIds && userData.roleIds.length > 0) {
        assignedRoleCodes = userData.roleIds
          .map(id => roles.find(r => r.id === id)?.code)
          .filter((code): code is string => Boolean(code));
      } else if (userData.roleId) {
        const singleRole = roles.find(item => item.id === userData.roleId);
        if (singleRole) assignedRoleCodes = [singleRole.code];
      }

      const assignedPermissions = (config.enableUserDirectPermissions && userData.directPermissions)
        ? userData.directPermissions
        : [];

      await api.updateUserAuthorization(String(response.data.id), {
        roles: assignedRoleCodes,
        permissions: assignedPermissions,
      });
    }
    await reloadUsers();
  };

  const updateUser = (id: string, updates: Partial<User>) => {
    setUsers(prev =>
      prev.map(u => {
        if (u.id === id) {
          let roleIds = updates.roleIds ?? u.roleIds ?? (u.roleId ? [u.roleId] : []);
          if (updates.roleId && (!updates.roleIds || updates.roleIds.length === 0)) {
            roleIds = [updates.roleId];
          }
          const matchingRoles = roles.filter(r => roleIds.includes(r.id));
          const roleNames = matchingRoles.map(r => r.name);
          const roleName = roleNames.length > 0 ? roleNames.join('、') : u.roleName;
          const roleId = roleIds[0] ?? u.roleId;

          return {
            ...u,
            ...updates,
            roleId,
            roleName,
            roleIds,
            roleNames,
            directPermissions: updates.directPermissions ?? u.directPermissions ?? [],
          };
        }
        return u;
      })
    );
  };

  const saveUser = async (user: User) => {
    await api.updateUser(user.id, {
      nickname: user.name,
      email: user.email,
      phoneNumber: user.phone.trim() || null,
    });
    await reloadUsers();
  };

  const saveUserAuthorization = async (user: User) => {
    const config = getFeatureConfig();
    let assignedRoleCodes: string[] = [];

    if (config.enableMultiRole && user.roleIds && user.roleIds.length > 0) {
      assignedRoleCodes = user.roleIds
        .map(id => roles.find(r => r.id === id)?.code)
        .filter((code): code is string => Boolean(code));
    } else {
      const singleRole = roles.find(item => item.id === user.roleId);
      if (singleRole) assignedRoleCodes = [singleRole.code];
    }

    const assignedPermissions = (config.enableUserDirectPermissions && user.directPermissions)
      ? user.directPermissions
      : [];

    await api.updateUserAuthorization(user.id, {
      roles: assignedRoleCodes,
      permissions: assignedPermissions,
    });
    await reloadUsers();
  };

  const saveUserStatus = async (user: User) => {
    await api.updateUserStatus(user.id, { isEnabled: user.status === 'active' });
    await reloadUsers();
  };

  const deleteUser = (id: string) => {
    setUsers(prev => prev.filter(u => u.id !== id));
  };

  const removeUser = async (id: string) => {
    await api.deleteUser(id);
    await reloadUsers();
  };

  const resetUserPassword = async (id: string, password: string, currentPassword: string) => {
    await api.resetPassword(id, password, currentPassword);
  };

  const resetUserTwoFactor = async (id: string) => {
    await api.resetUserTwoFactor(id);
    await reloadUsers();
  };

  const getRoleById = (id: string) => {
    return roles.find(r => r.id === id);
  };

  const getRolePermissions = (roleId: string): PermissionCode[] => {
    const role = roles.find(r => r.id === roleId);
    return role ? role.permissions : [];
  };

  const getUserEffectivePermissions = (user: User): PermissionCode[] => {
    const userRoleIds = user.roleIds && user.roleIds.length > 0 ? user.roleIds : (user.roleId ? [user.roleId] : []);
    const matchingRoles = roles.filter(r => userRoleIds.includes(r.id));

    if (user.isAdministrator || matchingRoles.some(r => r.isAdministrator)) {
      return allPermissions.map(p => p.code);
    }

    const rolePerms = matchingRoles.flatMap(r => r.permissions);
    const directPerms = user.directPermissions || [];
    return Array.from(new Set([...rolePerms, ...directPerms]));
  };

  const resetToDefaults = () => {
    setRoles(DEFAULT_ROLES);
    setUsers(DEFAULT_USERS);
    setAllPermissions(ALL_PERMISSIONS);
  };

  const createRole = async (name: string, permissions: PermissionCode[], displayName = name, description = '') => {
    await api.createRole({ name, displayName, description, permissions });
    await reloadRoles();
  };

  const removeRole = async (id: string) => {
    await api.deleteRole(id);
    await reloadRoles();
  };

  return (
    <PermissionContext.Provider
      value={{
        roles,
        users,
        allPermissions,
        addRole,
        updateRole,
        deleteRole,
        updateRolePermissions,
        saveRole,
        saveRoles,
        addUser,
        createUser,
        updateUser,
        saveUser,
        saveUserAuthorization,
        saveUserStatus,
        deleteUser,
        removeUser,
        resetUserPassword,
        resetUserTwoFactor,
        getRoleById,
        getRolePermissions,
        getUserEffectivePermissions,
        resetToDefaults,
        createRole,
        removeRole,
        fetchUsers,
        reloadUsers,
        reloadRoles,
        reloadPermissions,
        totalUserCount,
        isAllUsersLoaded,
      }}
    >
      {children}
    </PermissionContext.Provider>
  );
};

export const usePermissions = () => {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionProvider');
  }
  return context;
};
