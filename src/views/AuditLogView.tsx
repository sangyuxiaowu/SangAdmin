import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Loader2, Search } from 'lucide-react';
import { api } from '../api/client';
import type { AuthAuditLogItem } from '../api/contracts';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { CustomSelect } from '../components/common/CustomSelect';
import { AccessDeniedView } from './AccessDeniedView';
import { DEFAULT_AVATAR } from '../utils';

interface AuditLogViewProps {
  onNavigate: (path: string) => void;
}

const formatTimestamp = (value: string) => new Date(value).toLocaleString();
const csvCell = (value: string | number | null | undefined) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const actionLabels: Record<string, string> = {
  'auth.login.success': '登录成功',
  'auth.login.failure': '登录失败',
  'auth.login.blocked': '登录被拦截',
  'auth.logout': '退出登录',
  'auth.password.change': '修改本人密码',
  'auth.login.session-creation': '创建会话失败',
  'users.create': '创建用户',
  'users.update': '更新用户资料',
  'users.status.update': '更新用户状态',
  'users.authorization.update': '更新用户授权',
  'users.password.reset': '重置用户密码',
  'users.delete': '删除用户',
  'roles.create': '创建角色',
  'roles.update': '更新角色与权限',
  'roles.delete': '删除角色',
  'auth-security.settings.update': '更新认证安全策略',
  'auth-security.ip-ban': '封禁 IP',
  'auth-security.ip-unban': '解除 IP 封禁',
  'auth-security.ip-ban.clear': '清空 IP 封禁',
};
const outcomeLabels: Record<string, string> = { success: '成功', failure: '失败', denied: '已拒绝' };
const getActionLabel = (action: string) => actionLabels[action] || action;
const getOutcomeLabel = (outcome: string) => outcomeLabels[outcome] || outcome;

export const AuditLogView: React.FC<AuditLogViewProps> = ({ onNavigate }) => {
  const { hasPermission } = useAuth();
  const { showAlert } = useModal();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [outcome, setOutcome] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [logs, setLogs] = useState<AuthAuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, outcome, pageSize]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    void api.queryAuthAuditLogs({
      pageIndex: page,
      pageSize,
      keyword: debouncedSearch.trim() || undefined,
      outcome: outcome === 'all' ? undefined : outcome,
    }).then(response => {
      if (!active) return;
      setLogs(response.data.data);
      setTotal(response.data.count);
    }).catch(error => {
      if (!active) return;
      setLogs([]);
      setTotal(0);
      showAlert({
        title: '审计日志加载失败',
        message: error instanceof Error ? error.message : '无法加载认证服务审计日志',
        type: 'danger',
      });
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [page, pageSize, debouncedSearch, outcome, showAlert]);

  if (!hasPermission('auth-audit:read')) {
    return <AccessDeniedView requiredPermission="auth-audit:read" onNavigate={onNavigate} />;
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const handleExportAudit = () => {
    const rows = [
      ['服务', '动作', '结果', '操作者 ID', '操作者', '资源类型', '资源 ID', 'IP', '关联 ID', 'Trace ID', '摘要', '发生时间'],
      ...logs.map(log => [
        log.serviceName, log.action, log.outcome, log.actorUserId, log.actorUserName,
        log.resourceType, log.resourceId, log.clientIp, log.correlationId, log.traceId,
        log.summary, formatTimestamp(log.occurredAtUtc),
      ]),
    ];
    const content = `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `auth-audit-logs-page-${page}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center space-x-2">
            <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">认证服务审计日志</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">当前展示 AuthService 的本地审计副本，可按标准字段与其他服务日志关联。</p>
        </div>
        <button type="button" onClick={handleExportAudit} disabled={logs.length === 0 || isLoading} className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
          <Download className="w-4 h-4" />
          <span>导出当前页 CSV</span>
        </button>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="搜索操作人、动作、资源或摘要..." className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <CustomSelect value={outcome} onChange={setOutcome} modalTitle="筛选审计结果" className="!w-44 shrink-0 self-start sm:self-auto" options={[
          { value: 'all', label: '全部结果' },
          { value: 'success', label: '成功' },
          { value: 'failure', label: '失败' },
          { value: 'denied', label: '已拒绝' },
        ]} />
      </div>

      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 font-semibold uppercase tracking-wider">
              <th className="py-3.5 px-4">操作者</th><th className="py-3.5 px-4">动作 / 结果</th><th className="py-3.5 px-4">资源与摘要</th><th className="py-3.5 px-4">IP</th><th className="py-3.5 px-4">服务 / 链路</th><th className="py-3.5 px-4">发生时间</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {isLoading ? (
                <tr><td colSpan={6} className="py-12 text-center text-slate-400"><Loader2 className="inline w-4 h-4 animate-spin mr-2" />正在加载审计日志...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-slate-400">未找到符合条件的认证审计日志</td></tr>
              ) : logs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center space-x-2.5">
                      <img src={DEFAULT_AVATAR} alt="" className="w-7 h-7 rounded-full object-cover" />
                      <div><p className="font-semibold text-slate-800 dark:text-slate-200">{log.actorUserName || log.actorUserId || '匿名请求'}</p><p className="mt-0.5 text-[11px] text-slate-400">{log.actorUserId || '未认证'}</p></div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4"><p className="font-semibold text-indigo-600 dark:text-indigo-400">{getActionLabel(log.action)}</p><p className="mt-1 text-slate-400" title={log.action}>{getOutcomeLabel(log.outcome)}</p></td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300"><p>{log.resourceType}{log.resourceId ? ` / ${log.resourceId}` : ''}</p><p className="mt-1 text-slate-400 max-w-xs truncate" title={log.summary || undefined}>{log.summary || '-'}</p></td>
                  <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">{log.clientIp || '-'}</td>
                  <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]"><p>{log.serviceName}</p><p className="mt-1 max-w-32 truncate" title={log.traceId || undefined}>{log.traceId || '-'}</p></td>
                  <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">{formatTimestamp(log.occurredAtUtc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>共 <strong className="font-semibold text-slate-800 dark:text-slate-200">{total}</strong> 条，第 <strong className="font-semibold text-slate-800 dark:text-slate-200">{page}</strong> / {totalPages} 页</span>
          <div className="flex items-center space-x-3">
            <label className="flex items-center space-x-1.5"><span>每页</span><select value={pageSize} onChange={event => setPageSize(Number(event.target.value))} className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-800 dark:text-slate-200"><option value={10}>10 条</option><option value={20}>20 条</option><option value={50}>50 条</option></select></label>
            <div className="flex items-center space-x-1">
              <button type="button" title="上一页" onClick={() => setPage(previous => Math.max(1, previous - 1))} disabled={page <= 1 || isLoading} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
              <button type="button" title="下一页" onClick={() => setPage(previous => Math.min(totalPages, previous + 1))} disabled={page >= totalPages || isLoading} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};