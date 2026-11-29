import React, { useEffect, useState } from 'react';
import {
  Sliders,
  ShieldAlert,
  Clock,
  Key,
  Save,
  Lock,
  Server,
  Database,
  RefreshCw,
  Cpu,
  Layers,
  Activity
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { api } from '../api/client';
import type { SystemPolicySettings } from '../api/contracts';
import { AccessDeniedView } from './AccessDeniedView';
import { FEATURE_CONFIG, getFeatureConfig, setFeatureOverride } from '../config/features';

interface SystemSettingsViewProps {
  onNavigate: (path: string) => void;
}

export const SystemSettingsView: React.FC<SystemSettingsViewProps> = ({ onNavigate }) => {
  const { hasPermission, addActivityLog, maintenanceMode, currentUser } = useAuth();
  const { showAlert } = useModal();
  const canRead = hasPermission('system-policy.read');
  const canUpdate = hasPermission('system-policy.update');
  const writesBlocked = maintenanceMode && !currentUser?.isAdministrator;

  const [featureConfig, setFeatureConfig] = useState(getFeatureConfig());

  const [maintenance, setMaintenance] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('30');
  const [passwordMinLength, setPasswordMinLength] = useState('12');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [require2FA, setRequire2FA] = useState(true);
  const [apiRateLimit, setApiRateLimit] = useState('1000');
  const [logRetentionDays, setLogRetentionDays] = useState('90');
  const [auditLogPersistence, setAuditLogPersistence] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  const applySettings = (settings: SystemPolicySettings) => {
    setSessionTimeout(String(settings.idleSessionTimeoutMinutes));
    setPasswordMinLength(String(settings.minimumPasswordLength));
    setApiRateLimit(String(settings.apiRequestsPerMinute));
    setLogRetentionDays(String(settings.auditLogRetentionDays));
    setAuditLogPersistence(settings.auditLogPersistenceEnabled);
    setTwoFactorEnabled(settings.twoFactorEnabled);
    setRequire2FA(settings.requireTwoFactorAuthentication);
    setMaintenance(settings.maintenanceMode);
  };

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setIsLoading(true);
    setLoadError('');
    void api.getSystemPolicySettings()
      .then(response => { if (active) applySettings(response.data); })
      .catch(error => { if (active) setLoadError(error instanceof Error ? error.message : '无法读取系统策略'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [canRead, reloadVersion]);

  const handleToggleFeature = (key: 'multiRole' | 'directPermissions', currentVal: boolean) => {
    const nextVal = !currentVal;
    setFeatureOverride(key, nextVal);
    setFeatureConfig(getFeatureConfig());
    const label = key === 'multiRole' ? '用户多角色支持' : '用户直接权限设置';
    addActivityLog('特性配置变更', `将【${label}】设置为 ${nextVal ? '开启' : '关闭'}`, 'info');
    showAlert({
      title: '特性配置已更新',
      message: `已将【${label}】切换为：${nextVal ? '开启' : '关闭'}，系统界面将实时适配。`,
      type: 'success'
    });
  };

  const handleResetFeatures = () => {
    setFeatureOverride('multiRole', null);
    setFeatureOverride('directPermissions', null);
    setFeatureConfig(getFeatureConfig());
    addActivityLog('特性配置重置', '重置系统多角色与直接权限配置为 .env 环境变量预设值', 'info');
    showAlert({
      title: '已重置配置',
      message: '已恢复为 .env 文件定义的环境变量原生默认值。',
      type: 'info'
    });
  };

  if (!canRead) {
    return <AccessDeniedView requiredPermission="system-policy.read" onNavigate={onNavigate} />;
  }

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdate || writesBlocked || isLoading || isSaving || loadError) {
      showAlert({
        title: '权限拦截',
        message: '权限不足：无法变更系统参数配置',
        type: 'danger'
      });
      return;
    }
    const settings: SystemPolicySettings = {
      idleSessionTimeoutMinutes: Number(sessionTimeout),
      minimumPasswordLength: Number(passwordMinLength),
      apiRequestsPerMinute: Number(apiRateLimit),
      auditLogPersistenceEnabled: auditLogPersistence,
      auditLogRetentionDays: Number(logRetentionDays),
      twoFactorEnabled,
      requireTwoFactorAuthentication: require2FA,
      maintenanceMode: maintenance,
    };
    const limits: [number, number, number][] = [
      [settings.idleSessionTimeoutMinutes, 1, 1440],
      [settings.minimumPasswordLength, 8, 128],
      [settings.apiRequestsPerMinute, 1, 1000000],
      [settings.auditLogRetentionDays, 1, 36500],
    ];
    if (limits.some(([value, minimum, maximum]) => !Number.isInteger(value) || value < minimum || value > maximum)) {
      showAlert({ title: '策略无效', message: '请填写允许范围内的整数。', type: 'warning' });
      return;
    }
    setIsSaving(true);
    try {
      const response = await api.updateSystemPolicySettings(settings);
      applySettings(response.data);
      addActivityLog('更新核心策略', '保存系统策略配置', 'success');
      showAlert({ title: '策略已保存', message: '当前会话的锁定和密码提示将在重新登录后更新。', type: 'success' });
    } catch (error) {
      showAlert({ title: '保存失败', message: error instanceof Error ? error.message : '无法保存系统策略', type: 'danger' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sliders className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              核心系统策略
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            管理会话锁定、密码长度、审计保留与维护状态
          </p>
        </div>
        <button type="button" onClick={() => setReloadVersion(version => version + 1)} disabled={isLoading || isSaving}
          aria-label="重新读取系统策略" title="重新读取系统策略"
          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {isLoading && <div role="status" className="text-sm text-slate-500">正在读取系统策略...</div>}
      {loadError && <div role="alert" className="text-sm text-rose-600">{loadError}</div>}
      {!isLoading && !loadError && <>
      <form onSubmit={handleSaveConfig} className="space-y-6 text-xs sm:text-sm">
        <fieldset disabled={!canUpdate || writesBlocked || isSaving} className="space-y-6 disabled:opacity-70">
        {/* Security & Access Policies */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-indigo-500" />
            <span>基础安全合规策略</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="idle-session-timeout" className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                无操作自动锁定会话时长 (分钟)
              </label>
              <input
                type="number"
                id="idle-session-timeout"
                required
                min="1"
                max="1440"
                value={sessionTimeout}
                onChange={event => setSessionTimeout(event.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="minimum-password-length" className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                强制强密码最小字符长度
              </label>
              <input
                type="number"
                id="minimum-password-length"
                required
                min="8"
                max="128"
                value={passwordMinLength}
                onChange={e => setPasswordMinLength(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="api-requests-per-minute" className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                单 IP 每分钟 API 限流阈值 (QPM)
              </label>
              <input
                type="number"
                id="api-requests-per-minute"
                required
                min="1"
                max="1000000"
                value={apiRateLimit}
                onChange={e => setApiRateLimit(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="audit-retention-days" className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                审计操作日志保留周期 (天)
              </label>
              <input
                type="number"
                id="audit-retention-days"
                required
                min="1"
                max="36500"
                value={logRetentionDays}
                onChange={e => setLogRetentionDays(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <label className="flex items-center space-x-3 cursor-pointer">
              <input type="checkbox" checked={auditLogPersistence} onChange={event => setAuditLogPersistence(event.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4" />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200">审计操作日志入库</span>
                <p className="text-[11px] text-slate-400">
                  关闭后仅停止新增记录入库，结构化日志、历史查询与过期清理不受影响。
                </p>
              </div>
            </label>
            {FEATURE_CONFIG.enableTwoFactor && <>
            <label className="flex items-center space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={twoFactorEnabled}
                onChange={e => setTwoFactorEnabled(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
              />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200">启用后端 2FA 功能</span>
                <p className="text-[11px] text-slate-400">
                  控制 TOTP、Passkey、恢复码和登录二次验证。前端显示由 VITE_ENABLE_TWO_FACTOR 独立配置。
                </p>
              </div>
            </label>
            <label className={`flex items-center space-x-3 ${twoFactorEnabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
              <input
                type="checkbox"
                checked={require2FA}
                disabled={!twoFactorEnabled}
                onChange={e => setRequire2FA(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
              />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  强制全员开启 2FA 双因子安全身份验证
                </span>
                <p className="text-[11px] text-slate-400">
                  仅在启用后端 2FA 时生效。未绑定 TOTP 或 Passkey 的用户需先完成绑定，之后登录需第二因素。
                </p>
              </div>
            </label>
            </>}

            <label className="flex items-center space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={maintenance}
                onChange={e => setMaintenance(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
              />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  开启系统维护模式
                </span>
                <p className="text-[11px] text-slate-400">
                  非内置管理员登录时提示维护卡片，并暂时阻断写入请求。
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Feature Flags for Multi-Role and Direct Permissions */}
        {!import.meta.env.PROD && <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" />
                <span>用户权限架构特性配置 (Feature Flags)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                与后端系统架构对齐，支持环境变量配置与控制台动态测试
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFeatures}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>重置为 .env 预设值</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Multi-Role Card */}
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                    单用户多角色模型 (Multi-Role)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      featureConfig.enableMultiRole
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {featureConfig.enableMultiRole ? '已开启' : '已关闭'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
                  环境变量：<code className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 font-mono text-[10px]">VITE_ENABLE_MULTI_ROLE</code>
                  <br />
                  开启后支持为单个用户关联并继承多个角色身份，角色权限自动合并生效。
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  .env 默认值: {featureConfig.env.multiRole ? 'true' : 'false'}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleFeature('multiRole', featureConfig.enableMultiRole)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    featureConfig.enableMultiRole
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                      : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-xs'
                  }`}
                >
                  {featureConfig.enableMultiRole ? '切换为单角色模式' : '开启多角色模式'}
                </button>
              </div>
            </div>

            {/* Direct Permissions Card */}
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                    用户直接权限设置 (Direct Permissions)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      featureConfig.enableUserDirectPermissions
                        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {featureConfig.enableUserDirectPermissions ? '已开启' : '已关闭'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
                  环境变量：<code className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 font-mono text-[10px]">VITE_ENABLE_USER_DIRECT_PERMISSIONS</code>
                  <br />
                  开启后管理员可脱离角色、直接为具体用户分配额外独立权限，与角色权限求并集生效。
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  .env 默认值: {featureConfig.env.userDirectPermissions ? 'true' : 'false'}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleFeature('directPermissions', featureConfig.enableUserDirectPermissions)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    featureConfig.enableUserDirectPermissions
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                      : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-xs'
                  }`}
                >
                  {featureConfig.enableUserDirectPermissions ? '关闭直接权限设置' : '开启直接权限设置'}
                </button>
              </div>
            </div>
          </div>
        </div>}

        {/* Database & Cluster Runtime Status */}
        {import.meta.env.MODE === 'mock' && <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-500" />
            <span>分布式容器节点与集群状态</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                <span>组件内存占用</span>
              </div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-1">
                128 MB / 512 MB
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                <Database className="w-3.5 h-3.5 text-emerald-500" />
                <span>连接池状态</span>
              </div>
              <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                12/20 健康活跃
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                <Activity className="w-3.5 h-3.5 text-blue-500" />
                <span>集群健康评分</span>
              </div>
              <div className="text-sm font-bold text-blue-600 dark:text-blue-400 mt-1">
                99.98% SLA
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                <Layers className="w-3.5 h-3.5 text-purple-500" />
                <span>日志落盘加密</span>
              </div>
              <div className="text-sm font-bold text-purple-600 dark:text-purple-400 mt-1">
                AES-256-GCM
              </div>
            </div>
          </div>
        </div>}

        {canUpdate && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving || writesBlocked}
              className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? '正在保存...' : '保存更新策略'}</span>
            </button>
          </div>
        )}
        </fieldset>
      </form>
      </>}
    </div>
  );
};
