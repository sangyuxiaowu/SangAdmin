import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Search,
  UserPlus,
  Filter,
  MoreVertical,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  X,
  Key,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
  Mail,
  Phone,
  Check,
  Copy,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  Fingerprint
} from 'lucide-react';
import { usePermissions } from '../context/PermissionContext';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { CustomSelect } from '../components/common/CustomSelect';
import { MultiRoleSelector } from '../components/business/users/MultiRoleSelector';
import { UserDirectPermissionsModal } from '../components/business/users/UserDirectPermissionsModal';
import { getFeatureConfig } from '../config/features';
import { SecurityVerificationCard } from '../components/business/security/SecurityVerificationCard';
import type { SecurityVerificationHandle } from '../components/business/security/SecurityVerificationCard';
import type { TwoFactorStatus } from '../api/contracts';
import { api } from '../api/client';
import type { User, UserStatus, PermissionCode } from '../types';
import { AccessDeniedView } from './AccessDeniedView';
import { DEFAULT_AVATAR } from '../utils';
import { useOrganizationAccess } from '../context/OrganizationAccessContext';
import { UserTransferDialog } from '../components/business/users/UserTransferDialog';
import { transferDestinations } from '../utils/organizations';
import { OrganizationScopeDialog } from '../components/business/organizations/OrganizationScopeDialog';

interface UserManagementViewProps {
  onNavigate: (path: string) => void;
}

const generatePassword = (minimumLength: number) => {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
  const values = new Uint32Array(Math.max(24, minimumLength));
  crypto.getRandomValues(values);
  return Array.from(values, value => characters[value % characters.length]).join('');
};

const getPageNumbers = (current: number, total: number): (number | string)[] => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, '...', total];
  }
  if (current >= total - 3) {
    return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
};

export const UserManagementView: React.FC<UserManagementViewProps> = ({ onNavigate }) => {
  const {
    users,
    roles,
    allPermissions,
    createUser,
    saveUser,
    saveUserAuthorization,
    saveUserStatus,
    removeUser,
    resetUserPassword,
    resetUserTwoFactor,
    reloadUsers,
    reloadRoles,
    reloadPermissions,
    fetchUsers,
    isAllUsersLoaded,
    totalUserCount
  } = usePermissions();
  const { currentUser, hasPermission, addActivityLog, clientPolicy, twoFactorEnabled, systemMode } = useAuth();
  const organizationEnabled = systemMode?.organizationEnabled === true;
  const { access, can, canGlobal, reload: reloadAccess } = useOrganizationAccess();
  const canAuthorize = canGlobal('users.authorization');
  const canTarget = (permission: PermissionCode, user: User) =>
    can(permission, user.organizationId) && (!user.isAdministrator || !!currentUser?.isAdministrator);
  const availableRoles = (organizationId?: string | null) => roles.filter(role =>
    !role.isAdministrator || (!!currentUser?.isAdministrator && (!organizationEnabled || organizationId === systemMode?.rootOrganizationId)));
  const createOptions = access?.organizations.filter(option => option.isEffectivelyEnabled && can('users.create', option.id)) ?? [];
  const minimumPasswordLength = clientPolicy?.minimumPasswordLength ?? 12;
  const { showAlert, showConfirm } = useModal();
  const verificationRef = React.useRef<SecurityVerificationHandle>(null);
  const [securityStatus, setSecurityStatus] = useState<TwoFactorStatus | null>(null);

  const [featureConfig, setFeatureConfig] = useState(getFeatureConfig());

  useEffect(() => {
    const handleConfigChange = () => setFeatureConfig(getFeatureConfig());
    window.addEventListener('feature-config-changed', handleConfigChange);
    return () => window.removeEventListener('feature-config-changed', handleConfigChange);
  }, []);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // 分页状态
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [serverUsers, setServerUsers] = useState<User[]>([]);
  const [serverTotal, setServerTotal] = useState<number>(0);
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(false);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // 搜索框防抖处理
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // 当搜索词或筛选条件改变时，重置回第一页
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, roleFilter, statusFilter, pageSize]);

  // 初始化加载角色与用户
  useEffect(() => {
    if (!hasPermission('users.read')) return;

    void (async () => {
      const loadedRoles = hasPermission('roles.read') ? await reloadRoles() : undefined;
      await reloadUsers(loadedRoles);
    })().catch(error => showAlert({ title: '用户加载失败', message: error instanceof Error ? error.message : '无法加载用户', type: 'danger' }));
  }, []);
  useEffect(() => {
    if (canAuthorize) void reloadPermissions().catch(error => showAlert({
      title: '权限清单加载失败', message: error instanceof Error ? error.message : '无法加载权限清单', type: 'danger',
    }));
  }, [canAuthorize]);

  // 如果没有加载完全，搜索用户、筛选、分页需要采用后端API接口
  useEffect(() => {
    if (isAllUsersLoaded) return;

    let active = true;
    setIsLoadingUsers(true);

    void (async () => {
      try {
        const res = await fetchUsers({
          pageIndex: currentPage,
          pageSize,
          keyword: debouncedSearch.trim() || undefined,
          roleId: roleFilter !== 'all' ? roleFilter : undefined,
          isEnabled: statusFilter === 'all' ? undefined : statusFilter === 'active',
        });
        if (active) {
          setServerUsers(res.users);
          setServerTotal(res.total);
        }
      } catch (error) {
        if (active) {
          setServerUsers([]);
          setServerTotal(0);
          showAlert({ title: '用户查询失败', message: error instanceof Error ? error.message : '无法查询用户', type: 'danger' });
        }
      } finally {
        if (active) {
          setIsLoadingUsers(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [isAllUsersLoaded, currentPage, pageSize, debouncedSearch, roleFilter, statusFilter, refreshTrigger]);

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetPassUser, setResetPassUser] = useState<User | null>(null);
  const [directPermUser, setDirectPermUser] = useState<User | null>(null);
  const [transferUser, setTransferUser] = useState<User | null>(null);
  const [scopeUser, setScopeUser] = useState<User | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [resetPasswordError, setResetPasswordError] = useState('');
  const [passwordCopied, setPasswordCopied] = useState(false);

  // Scroll lock when any modal is open
  useEffect(() => {
    if (isAddModalOpen || editingUser || resetPassUser || directPermUser) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [isAddModalOpen, editingUser, resetPassUser, directPermUser]);

  // New user form state
  const [formData, setFormData] = useState({
    username: '',
    name: '',
    email: '',
    phone: '',
    department: '',
    position: '',
    organizationId: '',
    roleId: '',
    roleIds: [] as string[],
    directPermissions: [] as PermissionCode[],
    status: 'active' as UserStatus,
    avatar: DEFAULT_AVATAR,
    bio: '',
    password: ''
  });

  if (!hasPermission('users.read')) {
    return <AccessDeniedView requiredPermission="users.read" onNavigate={onNavigate} />;
  }

  // 已完全加载模式下的本地过滤与搜索
  const localFilteredUsers = useMemo(() => {
    if (!isAllUsersLoaded) return [];

    const kw = search.trim().toLowerCase();
    return users.filter(user => {
      const matchesSearch =
        !kw ||
        user.name.toLowerCase().includes(kw) ||
        user.username.toLowerCase().includes(kw) ||
        user.email.toLowerCase().includes(kw) ||
        user.phone.includes(kw);

      const matchesRole =
        roleFilter === 'all' ||
        user.roleId === roleFilter ||
        (user.roleIds && user.roleIds.includes(roleFilter));
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [isAllUsersLoaded, users, search, roleFilter, statusFilter, organizationEnabled]);

  // 计算当前数据总量与总页数
  const totalRecords = isAllUsersLoaded ? localFilteredUsers.length : serverTotal;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  // 保证 currentPage 不超出有效页码范围
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // 当前页要显示的用户列表
  const displayedUsers = useMemo(() => {
    if (!isAllUsersLoaded) {
      return serverUsers;
    }
    const start = (currentPage - 1) * pageSize;
    return localFilteredUsers.slice(start, start + pageSize);
  }, [isAllUsersLoaded, serverUsers, localFilteredUsers, currentPage, pageSize]);

  const triggerRefresh = () => {
    setRefreshTrigger(t => t + 1);
  };

  const handleSaveNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission('users.create')) {
      showAlert({
        title: '权限拦截',
        message: '权限不足：当前角色账号无法创建新用户',
        type: 'danger'
      });
      return;
    }

    try {
      await createUser(formData, formData.password, canAuthorize);
    } catch (error) {
      showAlert({ title: '创建失败', message: error instanceof Error ? error.message : '创建用户失败', type: 'danger' });
      return;
    }
    addActivityLog('创建用户', `成功添加后台新用户【${formData.name}】(${formData.username})`, 'success');
    setIsAddModalOpen(false);
    triggerRefresh();

    showAlert({
      title: '操作成功',
      message: `已成功创建新后台账号【${formData.name}】！`,
      type: 'success'
    });

    // Reset form
    setFormData({
      username: '',
      name: '',
      email: '',
      phone: '',
      department: '',
      position: '',
      organizationId: '',
      roleId: '',
      roleIds: [],
      directPermissions: [],
      status: 'active',
      avatar: DEFAULT_AVATAR,
      bio: '',
      password: ''
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || (!canTarget('users.update', editingUser) && !canAuthorize)) return;

    try {
      if (canTarget('users.update', editingUser)) {
        await saveUser(editingUser);
      }
      if (canAuthorize) {
        await saveUserAuthorization(editingUser);
      }
    } catch (error) {
      showAlert({ title: '修改失败', message: error instanceof Error ? error.message : '修改用户失败', type: 'danger' });
      return;
    }
    addActivityLog('更新用户', `修改了用户【${editingUser.name}】的资料或角色，组织归属未改变`, 'info');
    setEditingUser(null);
    triggerRefresh();
    showAlert({
      title: '修改保存',
      message: `用户【${editingUser.name}】的信息已成功更新。`,
      type: 'success'
    });
  };

  const handleToggleStatus = async (user: User) => {
    if (user.id === currentUser?.id) {
      showAlert({
        title: '安全保护',
        message: '不允许冻结或解封当前登录用户。',
        type: 'warning'
      });
      return;
    }

    if (!hasPermission('users.status')) {
      showAlert({
        title: '权限不足',
        message: '权限不足：无法修改用户状态',
        type: 'danger'
      });
      return;
    }
    const newStatus: UserStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await saveUserStatus({ ...user, status: newStatus });
      triggerRefresh();
    } catch (error) {
      showAlert({ title: '状态更新失败', message: error instanceof Error ? error.message : '更新用户状态失败', type: 'danger' });
      return;
    }
    addActivityLog(
      '状态变更',
      `将用户【${user.name}】状态设置为 ${newStatus === 'active' ? '正常激活' : '暂停封禁'}`,
      newStatus === 'active' ? 'success' : 'warning'
    );
  };

  const handleResetTwoFactor = (user: User) => {
    if (!twoFactorEnabled || !currentUser?.isAdministrator || !hasPermission('users.two-factor-reset')) return;
    if (user.id === currentUser.id || user.isAdministrator) {
      showAlert({
        title: '安全保护',
        message: '超级管理员的 2FA 只能通过登录服务器上的 AdminBootstrap 工具清除。',
        type: 'warning'
      });
      return;
    }

    const performReset = async () => {
      showConfirm({
        title: '清除用户的全部 2FA',
        message: `将清除用户【${user.name}】的 Passkey、TOTP、恢复码和既有会话。该操作不可撤销。`,
        type: 'danger',
        confirmText: '确认清除',
        onConfirm: async () => {
          try {
            await resetUserTwoFactor(user.id);
            triggerRefresh();
            addActivityLog('清除用户 2FA', `清除了用户【${user.name}】的全部安全凭据`, 'warning');
            showAlert({ title: '已清除', message: '目标用户的全部 2FA 凭据、恢复码和旧会话已失效。', type: 'success' });
          } catch (error) {
            showAlert({ title: '清除失败', message: error instanceof Error ? error.message : '无法清除用户 2FA', type: 'danger' });
          }
        }
      });
    };

    void (async () => {
      try {
        const status = await api.getTwoFactorStatus();
        setSecurityStatus(status.data);
        if (status.data.verifiedUntilUtc && Date.parse(status.data.verifiedUntilUtc) > Date.now()) {
          performReset();
        } else {
          verificationRef.current?.open();
        }
      } catch (error) {
        showAlert({ title: '无法读取安全状态', message: error instanceof Error ? error.message : '请稍后重试', type: 'danger' });
      }
    })();
  };

  const handleDelete = (user: User) => {
    if (user.id === currentUser?.id) {
      showAlert({
        title: '安全保护',
        message: '不允许删除当前登录用户。',
        type: 'warning'
      });
      return;
    }

    if (!hasPermission('users.delete')) {
      showAlert({
        title: '权限不足',
        message: '权限不足：无法删除用户账号',
        type: 'danger'
      });
      return;
    }

    showConfirm({
      title: '确认彻底删除用户',
      message: `确定要彻底移除用户【${user.name}】的系统账号吗？此操作不可撤销且无法恢复。`,
      type: 'danger',
      confirmText: '确认删除',
      cancelText: '取消',
      onConfirm: async () => {
        try {
          await removeUser(user.id);
          triggerRefresh();
        } catch (error) {
          showAlert({ title: '删除失败', message: error instanceof Error ? error.message : '删除用户失败', type: 'danger' });
          return;
        }
        addActivityLog('删除用户', `移除账号【${user.name}】`, 'danger');
        showAlert({
          title: '已删除账号',
          message: `用户账号【${user.name}】已成功彻底清理。`,
          type: 'info'
        });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {twoFactorEnabled && currentUser?.isAdministrator && hasPermission('users.two-factor-reset') && securityStatus && (
        <SecurityVerificationCard
          ref={verificationRef}
          totpEnabled={securityStatus.enabled}
          hasPasskeys={securityStatus.hasPasskeys}
          verifiedUntilUtc={securityStatus.verifiedUntilUtc}
          verificationMethod={securityStatus.verificationMethod}
          onVerified={verification => setSecurityStatus(previous => previous ? {
            ...previous,
            verifiedUntilUtc: verification.validUntilUtc,
            verificationMethod: verification.method,
          } : previous)}
          onExpired={() => setSecurityStatus(previous => previous ? {
            ...previous, verifiedUntilUtc: null, verificationMethod: null,
          } : previous)}
        />
      )}
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center space-x-2">
            <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              系统用户账号管理
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            支持检索账号列表、分配角色模型、配置直接权限、重置安全密钥与冻结异常账号
          </p>
        </div>

        <button className="text-sm text-indigo-600" onClick={() => {
          void Promise.all([reloadUsers(), reloadAccess()]).then(() => triggerRefresh()).catch(error =>
            showAlert({ title: '刷新失败', message: error instanceof Error ? error.message : '用户刷新失败', type: 'danger' }));
        }}>刷新用户</button>
        {hasPermission('users.create') && (!organizationEnabled || createOptions.length > 0) && (
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-lg shadow-indigo-500/20 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>新建后台账号</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        {/* Search input */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            name="user-list-search"
            autoComplete="off"
            role="searchbox"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="按姓名、用户名、邮箱或手机号搜索..."
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <CustomSelect
            value={roleFilter}
            onChange={val => setRoleFilter(val)}
            modalTitle="筛选角色模型"
            className="w-36 sm:w-40"
            options={[
              { value: 'all', label: '全角色模型筛选' },
              ...roles.map(r => ({ value: r.id, label: r.name }))
            ]}
          />

          <CustomSelect
            value={statusFilter}
            onChange={val => setStatusFilter(val)}
            modalTitle="筛选账号状态"
            className="w-32 sm:w-36"
            options={[
              { value: 'all', label: '全账号状态' },
              { value: 'active', label: '正常激活' },
              { value: 'suspended', label: '冻结封禁' }
            ]}
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {isLoadingUsers && displayedUsers.length > 0 && (
          <div className="absolute inset-0 bg-white/50 dark:bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center z-10 transition-opacity">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/80 text-white text-xs shadow-lg">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>数据加载中...</span>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">用户信息</th>
                <th className="py-3.5 px-4">联系方式</th>
                {organizationEnabled && <th className="py-3.5 px-4">所属机构</th>}
                <th className="py-3.5 px-4">角色与权限</th>
                <th className="py-3.5 px-4">状态</th>
                <th className="py-3.5 px-4">最近登录时间</th>
                <th className="py-3.5 px-4 text-right">操作行为</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {displayedUsers.map(user => {
                const isActive = user.status === 'active';
                const isCurrentUser = user.id === currentUser?.id;
                return (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-3">
                        <img
                          src={user.avatar || DEFAULT_AVATAR}
                          alt={user.name || '用户'}
                          className="w-9 h-9 rounded-full object-cover ring-2 ring-indigo-500/20 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            {user.name}
                            {isCurrentUser && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                                本人
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400 font-mono">@{user.username}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{user.email}</span>
                          {user.emailConfirmed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-label="邮箱已验证" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-amber-500" aria-label="邮箱未验证" />
                          )}
                        </div>
                        {user.phone && (
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{user.phone}</span>
                            {user.phoneNumberConfirmed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-label="手机号已验证" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-amber-500" aria-label="手机号未验证" />
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {organizationEnabled && <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {user.organizationName ?? user.organizationId ?? '未归属'}
                      </div>
                    </td>}

                    <td className="py-3.5 px-4">
                      {(() => {
                        const userRoleIds = user.roleIds && user.roleIds.length > 0 ? user.roleIds : (user.roleId ? [user.roleId] : []);
                        const matchedRoles = roles.filter(r => userRoleIds.includes(r.id));
                        const firstRole = matchedRoles[0];
                        const firstRoleName = firstRole?.name || user.roleName || '未分配角色';
                        const directCount = user.directPermissions?.length || 0;
                        const canAuth = canAuthorize;

                        return (
                          <div className="flex flex-col items-start leading-tight space-y-1">
                            {/* Row 1: Role badge + separate '等n个' text */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40"
                                title={firstRoleName}
                              >
                                <ShieldCheck className="w-3 h-3 mr-1 shrink-0" />
                                <span className="truncate max-w-[140px]">{firstRoleName}</span>
                                {firstRole?.isAdministrator && <span className="text-amber-500 ml-0.5">★</span>}
                              </span>
                              {featureConfig.enableMultiRole && matchedRoles.length > 1 && (
                                <span
                                  className="text-[11px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap cursor-help"
                                  title={matchedRoles.map(r => r.name).join('、')}
                                >
                                  等{matchedRoles.length}个
                                </span>
                              )}
                            </div>

                            {/* Row 2: N项独立权限 or +直接权限 */}
                            {featureConfig.enableMultiRole && !isCurrentUser && !user.isAdministrator && (
                              directCount > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => setDirectPermUser(user)}
                                  className="text-[11px] text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 hover:underline transition-colors text-left"
                                  title={canAuth ? '点击管理独立权限' : '点击查看独立权限'}
                                >
                                  {directCount}项独立权限
                                </button>
                              ) : canAuth ? (
                                <button
                                  type="button"
                                  onClick={() => setDirectPermUser(user)}
                                  className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors text-left"
                                  title="点击分配直接权限"
                                >
                                  +直接权限
                                </button>
                              ) : null
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="py-3.5 px-4">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 激活正常
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-500 dark:text-rose-400 font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> 状态冻结
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {user.lastLogin}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        {isCurrentUser ? (
                          <button
                            onClick={() => onNavigate('/profile')}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
                            title="前往个人中心"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        ) : (
                          <>
                            {(canTarget('users.update', user) || (canAuthorize && (!user.isAdministrator || currentUser?.isAdministrator))) && (
                              <button
                                onClick={() => setEditingUser({ ...user })}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
                                title="编辑用户信息"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}

                            {canTarget('users.password', user) && (
                              <button
                                onClick={() => {
                                  setCurrentPassword('');
                                  setGeneratedPassword('');
                                  setResetPasswordError('');
                                  setPasswordCopied(false);
                                  setResetPassUser(user);
                                }}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-amber-600 transition-colors"
                                title="重置安全密码"
                              >
                                <Key className="w-4 h-4" />
                              </button>
                            )}

                            {twoFactorEnabled && currentUser?.isAdministrator && hasPermission('users.two-factor-reset') && !user.isAdministrator && (
                              <button
                                onClick={() => handleResetTwoFactor(user)}
                                className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 transition-colors"
                                title="清除该用户的全部 2FA（需要本人有效第二因素）"
                              >
                                <Fingerprint className="w-4 h-4" />
                              </button>
                            )}

                            {canTarget('users.status', user) && (
                              <button
                                onClick={() => handleToggleStatus(user)}
                                className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                                  isActive
                                    ? 'text-slate-500 hover:text-rose-600'
                                    : 'text-rose-500 hover:text-emerald-600'
                                }`}
                                title={isActive ? '冻结该账号' : '解封该账号'}
                              >
                                {isActive ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                              </button>
                            )}
                          </>
                        )}

                        {organizationEnabled && can('users.transfer', user.organizationId) && !user.isAdministrator &&
                          transferDestinations(access?.organizations ?? [], access?.permissions['users.transfer'] ?? [], user.organizationId, false).length > 0 &&
                          <button className="p-1.5 rounded-lg text-indigo-600" onClick={() => setTransferUser(user)}>调拨</button>}
                        {organizationEnabled && canAuthorize && !user.isAdministrator &&
                          <button className="p-1.5 rounded-lg text-indigo-600" onClick={() => setScopeUser(user)}>组织范围</button>}
                        {canTarget('users.delete', user) && !isCurrentUser && (
                          <button
                            onClick={() => handleDelete(user)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 transition-colors"
                            title="彻底删除账号"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {displayedUsers.length === 0 && (
                <tr>
                  <td colSpan={organizationEnabled ? 7 : 6} className="py-12 text-center text-slate-400">
                    {isLoadingUsers ? (
                      <div className="inline-flex items-center gap-2 text-indigo-500">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>正在检索用户数据...</span>
                      </div>
                    ) : (
                      '未查找到符合过滤条件的用户账号'
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          {/* Left: Total records and current range */}
          <div className="flex items-center space-x-2">
            <span>
              共 <strong className="font-semibold text-slate-800 dark:text-slate-200">{totalRecords}</strong> 条数据
            </span>
            <span>•</span>
            <span>
              第 <strong className="font-semibold text-slate-800 dark:text-slate-200">{currentPage}</strong> / {totalPages} 页
            </span>
            {!isAllUsersLoaded && (
              <span
                className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-900/50"
                title="后端数据未全量加载，当前搜索、筛选与分页通过后端API接口实时查询"
              >
                后端检索模式
              </span>
            )}
          </div>

          {/* Right: Page size selector and navigation buttons */}
          <div className="flex items-center space-x-3">
            {/* Page size selector */}
            <div className="flex items-center space-x-1.5">
              <span>每页</span>
              <select
                value={pageSize}
                onChange={e => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value={10}>10 条</option>
                <option value={20}>20 条</option>
                <option value={50}>50 条</option>
              </select>
            </div>

            {/* Navigation buttons */}
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage <= 1 || isLoadingUsers}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="第一页"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage <= 1 || isLoadingUsers}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="上一页"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {/* Page number buttons */}
              {getPageNumbers(currentPage, totalPages).map((page, idx) =>
                page === '...' ? (
                  <span key={`ellipsis-${idx}`} className="px-2 py-1 text-slate-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(Number(page))}
                    disabled={isLoadingUsers}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-medium transition-colors ${
                      currentPage === page
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {page}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage >= totalPages || isLoadingUsers}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="下一页"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage >= totalPages || isLoadingUsers}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="最后一页"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add User Modal */}
      {isAddModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl ring-1 ring-slate-900/10 dark:ring-slate-100/10 max-h-[85vh] flex flex-col overflow-hidden my-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                新建系统后台账号
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewUser} className="space-y-4 overflow-y-auto pr-1 custom-scrollbar flex-1 min-h-0 text-xs flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    真实姓名 *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="如: 李大为"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    登录用户名 *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.username}
                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                    placeholder="如: li.dawei"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between font-semibold text-slate-700 dark:text-slate-300">
                  <span>初始密码 *</span>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, password: generatePassword(minimumPasswordLength) })}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                    title="生成随机密码"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>生成随机密码</span>
                  </button>
                </label>
                <input
                  type="text"
                  required
                  minLength={minimumPasswordLength}
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  placeholder={`至少 ${minimumPasswordLength} 个字符`}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    电子邮箱 *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="li.dawei@sang.cool"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    联系电话
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="13812345678"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {organizationEnabled && <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    所属机构
                  </label>
                  <select
                    required
                    aria-label="新用户所属机构"
                    value={formData.organizationId}
                    onChange={e => setFormData({ ...formData, organizationId: e.target.value, roleId: '', roleIds: [] })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                  ><option value="">选择有效机构</option>{createOptions.map(option => <option key={option.id} value={option.id}>{option.name} ({option.code})</option>)}</select>
                </div>}
                {canAuthorize && <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    分配角色模型 *
                  </label>
                  {featureConfig.enableMultiRole ? (
                    <MultiRoleSelector
                      roles={availableRoles(formData.organizationId)}
                      selectedRoleIds={formData.roleIds}
                      onChange={ids => setFormData({ ...formData, roleIds: ids, roleId: ids[0] || '' })}
                    />
                  ) : (
                    <CustomSelect
                      value={formData.roleId}
                      onChange={val => setFormData({ ...formData, roleId: val, roleIds: [val] })}
                      modalTitle="选择角色模型"
                      options={availableRoles(formData.organizationId).map(r => ({
                        value: r.id,
                        label: r.name,
                        description: r.description
                      }))}
                    />
                  )}
                </div>}
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-md shadow-indigo-500/20"
                >
                  确认添加
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Edit User Modal */}
      {editingUser && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setEditingUser(null)}
        >
          <div
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl ring-1 ring-slate-900/10 dark:ring-slate-100/10 max-h-[85vh] flex flex-col overflow-hidden my-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                编辑用户信息与归属角色
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="space-y-4 overflow-y-auto pr-1 custom-scrollbar flex-1 min-h-0 text-xs flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-3">
                {canTarget('users.update', editingUser) && <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    姓名
                  </label>
                  <input
                    type="text"
                    value={editingUser.name}
                    onChange={e => setEditingUser({ ...editingUser, name: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                  />
                </div>}
                {canAuthorize && <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    分配角色模型
                  </label>
                  {featureConfig.enableMultiRole ? (
                    <MultiRoleSelector
                      roles={availableRoles(editingUser.organizationId)}
                      selectedRoleIds={editingUser.roleIds || (editingUser.roleId ? [editingUser.roleId] : [])}
                      onChange={ids => {
                        const firstRoleId = ids[0] || '';
                        const matchingRoles = roles.filter(r => ids.includes(r.id));
                        setEditingUser({
                          ...editingUser,
                          roleIds: ids,
                          roleId: firstRoleId,
                          roleName: matchingRoles.map(r => r.name).join('、')
                        });
                      }}
                    />
                  ) : (
                    <CustomSelect
                      value={editingUser.roleId}
                      onChange={val => {
                        const r = roles.find(item => item.id === val);
                        setEditingUser({
                          ...editingUser,
                          roleId: val,
                          roleIds: [val],
                          roleName: r?.name || ''
                        });
                      }}
                      modalTitle="调整账号角色"
                      options={availableRoles(editingUser.organizationId).map(r => ({
                        value: r.id,
                        label: r.name,
                        description: r.description
                      }))}
                    />
                  )}
                </div>}
              </div>

              {featureConfig.enableUserDirectPermissions &&
                canAuthorize &&
                editingUser.id !== currentUser?.id &&
                !editingUser.isAdministrator && (
                <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                      <Key className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-amber-950 dark:text-amber-200">
                        用户独立直接权限
                      </div>
                      <div className="text-[11px] text-amber-700/80 dark:text-amber-400">
                        当前已直接赋予 {editingUser.directPermissions?.length || 0} 项用户权限
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = { ...editingUser };
                      setEditingUser(null);
                      setDirectPermUser(target);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-xs transition-all shrink-0"
                  >
                    配置直接权限
                  </button>
                </div>
              )}

              {canTarget('users.update', editingUser) && <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <span>电子邮箱</span>
                    {editingUser.emailConfirmed && <span className="text-emerald-600 dark:text-emerald-400">已验证</span>}
                  </label>
                  <input
                    type="email"
                    required
                    readOnly={editingUser.emailConfirmed}
                    value={editingUser.email}
                    onChange={e => setEditingUser({ ...editingUser, email: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 read-only:cursor-default read-only:opacity-60"
                  />
                </div>
                <div>
                  <label className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <span>联系电话</span>
                    {editingUser.phoneNumberConfirmed && <span className="text-emerald-600 dark:text-emerald-400">已验证</span>}
                  </label>
                  <input
                    type="tel"
                    readOnly={editingUser.phoneNumberConfirmed}
                    value={editingUser.phone}
                    onChange={e => setEditingUser({ ...editingUser, phone: e.target.value })}
                    placeholder="未绑定"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 read-only:cursor-default read-only:opacity-60"
                  />
                </div>
              </div>}

              {organizationEnabled && <p>所属机构：{editingUser.organizationName ?? editingUser.organizationId}。归属变更请使用独立调拨操作。</p>}

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-md"
                >
                  保存修改
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Reset Password Prompt */}
      {resetPassUser && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setResetPassUser(null)}
        >
          <form
            autoComplete="off"
            className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-center ring-1 ring-slate-900/10 dark:ring-slate-100/10 my-auto"
            onClick={e => e.stopPropagation()}
            onSubmit={async e => {
              e.preventDefault();
              if (!currentPassword) {
                setResetPasswordError('请输入当前登录用户密码。');
                return;
              }
              setResetPasswordError('');
              const password = generatePassword(minimumPasswordLength);
              try {
                await resetUserPassword(resetPassUser.id, password, currentPassword);
              } catch (error) {
                setResetPasswordError(error instanceof Error ? error.message : '重置密码失败');
                return;
              }
              addActivityLog('重置密码', `已重置用户【${resetPassUser.name}】的登录密码`, 'warning');
              setCurrentPassword('');
              setGeneratedPassword(password);
            }}
          >
            <button
              type="button"
              onClick={() => setResetPassUser(null)}
              className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
              aria-label="关闭重置密码弹窗"
              title="关闭"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
              <Key className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              重置用户密码凭证
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              请输入当前登录用户的密码以确认重置操作。
            </p>

            {generatedPassword ? (
              <>
                <div className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-3 font-mono text-sm font-bold text-amber-800 select-all dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                  {generatedPassword}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(generatedPassword);
                    setPasswordCopied(true);
                    setTimeout(() => setPasswordCopied(false), 2000);
                  }}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs shadow-md flex items-center justify-center gap-1.5"
                >
                  {passwordCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>复制新密码</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <input
                  type="password"
                  name="password-reset-verification"
                  autoComplete="new-password"
                  value={currentPassword}
                  onChange={e => {
                    setCurrentPassword(e.target.value);
                    setResetPasswordError('');
                  }}
                  placeholder="当前登录用户密码"
                  className="w-full mt-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-800 dark:text-slate-200"
                />
                {resetPasswordError && (
                  <div className="mt-2 mb-4 text-left text-xs text-red-600 dark:text-red-400" role="alert" aria-live="polite">
                    {resetPasswordError}
                  </div>
                )}
                <button
                  type="submit"
                  className={`w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs shadow-md ${resetPasswordError ? '' : 'mt-4'}`}
                >
                  生成并重置密码
                </button>
              </>
            )}
          </form>
        </div>,
        document.body
      )}

      {/* User Direct Permissions Modal */}
      {transferUser && <UserTransferDialog user={transferUser} onClose={() => setTransferUser(null)} onSaved={async () => { await reloadUsers(); triggerRefresh(); }} />}
      {scopeUser && <OrganizationScopeDialog subject="users" id={scopeUser.id} name={scopeUser.name} permissions={scopeUser.directPermissions ?? []}
        onClose={() => setScopeUser(null)} onSaved={async () => { await reloadUsers(); triggerRefresh(); }} />}
      {directPermUser && (
        <UserDirectPermissionsModal
          user={directPermUser}
          roles={roles}
          allPermissions={allPermissions}
          canEdit={canAuthorize}
          onClose={() => setDirectPermUser(null)}
          onSave={async (updatedPermissions) => {
            const updatedUser = {
              ...directPermUser,
              directPermissions: updatedPermissions
            };
            await saveUserAuthorization(updatedUser);
            triggerRefresh();
            addActivityLog(
              '直接权限变更',
              `已配置用户【${directPermUser.name}】的直接权限（现赋予 ${updatedPermissions.length} 项）`,
              'info'
            );
            showAlert({
              title: '配置已生效',
              message: `用户【${directPermUser.name}】的直接权限已成功保存生效！`,
              type: 'success'
            });
          }}
        />
      )}
    </div>
  );
};
