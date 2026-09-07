import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Shield,
  ShieldCheck,
  Key,
  Search,
  CheckSquare,
  Square,
  Sparkles,
  Info,
  CheckCircle2,
  Lock,
  Layers
} from 'lucide-react';
import type { User, Role, PermissionNode, PermissionCode } from '../../../types';
import { DEFAULT_AVATAR } from '../../../utils';

interface UserDirectPermissionsModalProps {
  user: User;
  roles: Role[];
  allPermissions: PermissionNode[];
  onClose: () => void;
  onSave: (updatedDirectPermissions: PermissionCode[]) => Promise<void>;
  canEdit?: boolean;
}

export const UserDirectPermissionsModal: React.FC<UserDirectPermissionsModalProps> = ({
  user,
  roles,
  allPermissions,
  onClose,
  onSave,
  canEdit = true,
}) => {
  const [selectedPermissions, setSelectedPermissions] = useState<PermissionCode[]>(() => [
    ...(user.directPermissions || []),
  ]);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [isSaving, setIsSaving] = useState(false);

  // Find all roles associated with this user
  const userRoleIds = user.roleIds && user.roleIds.length > 0 ? user.roleIds : (user.roleId ? [user.roleId] : []);
  const userRoles = roles.filter(r => userRoleIds.includes(r.id));
  const isSuperAdmin = user.isAdministrator || userRoles.some(r => r.isAdministrator);

  // Map each permission to roles that already grant it
  const roleInheritanceMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const perm of allPermissions) {
      const grantingRoles: string[] = [];
      for (const role of userRoles) {
        if (role.isAdministrator || role.permissions.includes(perm.code) || role.permissions.includes('*' as PermissionCode)) {
          grantingRoles.push(role.name);
        }
      }
      map.set(perm.code, grantingRoles);
    }
    return map;
  }, [allPermissions, userRoles]);

  // Group all permissions by category
  const categories = useMemo(() => {
    const cats = Array.from(new Set(allPermissions.map(p => p.category || '通用模块')));
    return cats;
  }, [allPermissions]);

  // Filter permissions
  const filteredPermissions = useMemo(() => {
    return allPermissions.filter(perm => {
      const matchesSearch =
        perm.name.toLowerCase().includes(search.toLowerCase()) ||
        perm.code.toLowerCase().includes(search.toLowerCase()) ||
        (perm.description && perm.description.toLowerCase().includes(search.toLowerCase()));

      const matchesCat = activeCategory === 'all' || (perm.category || '通用模块') === activeCategory;

      return matchesSearch && matchesCat;
    });
  }, [allPermissions, search, activeCategory]);

  const togglePermission = (code: PermissionCode) => {
    setSelectedPermissions(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const handleSelectAllGroup = (category: string) => {
    const groupPerms = allPermissions
      .filter(p => (p.category || '通用模块') === category)
      .map(p => p.code);

    setSelectedPermissions(prev => Array.from(new Set([...prev, ...groupPerms])));
  };

  const handleClearGroup = (category: string) => {
    const groupPerms = new Set(
      allPermissions
        .filter(p => (p.category || '通用模块') === category)
        .map(p => p.code)
    );

    setSelectedPermissions(prev => prev.filter(c => !groupPerms.has(c)));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave(selectedPermissions);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  // Effective permission counts
  const directCount = selectedPermissions.length;
  const inheritedOnlyCount = allPermissions.filter(p => {
    const inherited = (roleInheritanceMap.get(p.code) || []).length > 0 || isSuperAdmin;
    return inherited && !selectedPermissions.includes(p.code);
  }).length;
  const totalEffectiveCount = isSuperAdmin ? allPermissions.length : (directCount + inheritedOnlyCount);

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl h-[85vh] max-h-[820px] min-h-[520px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl ring-1 ring-slate-900/10 dark:ring-slate-100/10 flex flex-col overflow-hidden my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <img
              src={user.avatar || DEFAULT_AVATAR}
              alt={user.name}
              className="w-11 h-11 rounded-full object-cover ring-2 ring-indigo-500/20 shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {canEdit ? '用户直接权限配置' : '用户独立权限查看'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40">
                  {user.name} (@{user.username})
                </span>
                {!canEdit && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                    只读查看
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span>所属角色：</span>
                {userRoles.length > 0 ? (
                  userRoles.map(r => (
                    <span
                      key={r.id}
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                    >
                      <Shield className="w-3 h-3 mr-1 text-indigo-500" />
                      {r.name}
                      {r.isAdministrator && <span className="text-amber-500 ml-1">★超级管理</span>}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-400">未绑定角色</span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info Banner */}
        <div className="px-5 py-3 bg-amber-50/70 dark:bg-amber-950/20 border-b border-amber-100 dark:border-amber-900/30 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-300 shrink-0">
          <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>直接权限（User Direct Permissions）：</strong>
            独立赋予该账号的具体权限节点，与所属角色的所有权限自动合并生效（
            <span className="font-mono font-medium">最终权限 = 角色授权 ∪ 直接授权</span>
            ）。即使用户更换角色或角色权限收回，已直接授权的节点仍将持续对该用户生效。
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 items-center justify-between shrink-0">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 custom-scrollbar">
            <button
              onClick={() => setActiveCategory('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                activeCategory === 'all'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              全部模块 ({allPermissions.length})
            </button>
            {categories.map(cat => {
              const catTotal = allPermissions.filter(p => (p.category || '通用模块') === cat).length;
              const catDirect = selectedPermissions.filter(code =>
                allPermissions.some(p => p.code === code && (p.category || '通用模块') === cat)
              ).length;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    activeCategory === cat
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{cat}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${activeCategory === cat ? 'bg-indigo-700' : 'bg-slate-200 dark:bg-slate-700'}`}>
                    {catDirect > 0 ? `${catDirect}/${catTotal}` : catTotal}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="搜索权限点名称或编码..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Permissions Grid */}
        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar min-h-0 space-y-5">
          {categories
            .filter(cat => activeCategory === 'all' || activeCategory === cat)
            .map(category => {
              const categoryPermissions = filteredPermissions.filter(
                p => (p.category || '通用模块') === category
              );
              if (categoryPermissions.length === 0) return null;

              const totalInGroup = allPermissions.filter(p => (p.category || '通用模块') === category).length;
              const directInGroup = selectedPermissions.filter(c =>
                allPermissions.some(p => p.code === c && (p.category || '通用模块') === category)
              ).length;

              return (
                <div
                  key={category}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-800/20 p-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-slate-800/60 mb-3">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-500" />
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {category}
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        (已直接配置 {directInGroup} / {totalInGroup} 项)
                      </span>
                    </div>
                    {canEdit && (
                      <div className="flex items-center space-x-2 text-xs">
                        <button
                          type="button"
                          onClick={() => handleSelectAllGroup(category)}
                          className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 text-[11px] font-medium"
                        >
                          本组全选
                        </button>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <button
                          type="button"
                          onClick={() => handleClearGroup(category)}
                          className="text-slate-400 hover:text-rose-500 text-[11px]"
                        >
                          本组清空
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {categoryPermissions.map(perm => {
                      const isDirect = selectedPermissions.includes(perm.code);
                      const grantingRoles = roleInheritanceMap.get(perm.code) || [];
                      const isInherited = isSuperAdmin || grantingRoles.length > 0;

                      return (
                        <div
                          key={perm.code}
                          onClick={canEdit ? () => togglePermission(perm.code) : undefined}
                          className={`flex items-start gap-3 p-3 rounded-xl border transition-all select-none ${
                            canEdit ? 'cursor-pointer' : 'cursor-default'
                          } ${
                            isDirect
                              ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/60 shadow-sm'
                              : isInherited
                              ? 'bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-200/60 dark:border-indigo-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="pt-0.5 shrink-0">
                            {isDirect ? (
                              <CheckSquare className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                                {perm.name}
                              </span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                                {perm.code}
                              </span>
                            </div>
                            {perm.description && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mb-1.5">
                                {perm.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {isInherited && (
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-indigo-100/70 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                                  <ShieldCheck className="w-2.5 h-2.5 mr-0.5" />
                                  角色已赋予: {isSuperAdmin ? '超级管理' : grantingRoles.join('、')}
                                </span>
                              )}
                              {isDirect && (
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200">
                                  <Key className="w-2.5 h-2.5 mr-0.5" />
                                  用户直接授权
                                </span>
                              )}
                              {!isInherited && !isDirect && (
                                <span className="text-[10px] text-slate-400">
                                  未授权
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

          {filteredPermissions.length === 0 && (
            <div className="text-center py-12 text-slate-400 text-xs">
              未找到匹配的权限节点
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
              <span>直接授权：<strong>{directCount}</strong> 项</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
              <span>角色继承：<strong>{inheritedOnlyCount}</strong> 项</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>综合最终生效：<strong>{totalEffectiveCount}</strong> 项</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
            {canEdit ? (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedPermissions([...(user.directPermissions || [])])}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                >
                  重置修改
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-xs hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSave}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md shadow-indigo-500/20 transition-all flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSaving ? '正在保存...' : '保存直接权限'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-xs hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                关闭
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
