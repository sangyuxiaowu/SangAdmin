import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { api } from '../../../api/client';
import type { OrganizationScopeAssignment, OrganizationScopeSettings } from '../../../api/contracts';
import { useOrganizationAccess } from '../../../context/OrganizationAccessContext';
import { ManagementDialog, fieldClass, buttonClass, primaryButtonClass } from '../../common/ManagementDialog';

export const OrganizationScopeDialog: React.FC<{
  subject: 'roles' | 'users'; id: string; name: string; permissions: string[];
  onClose: () => void; onSaved: () => Promise<void>;
}> = ({ subject, id, name, permissions, onClose, onSaved }) => {
  const { access, reload } = useOrganizationAccess();
  const [settings, setSettings] = useState<OrganizationScopeSettings | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true); setError('');
    try { setSettings((await api.getOrganizationScopes(subject, id)).data); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '范围加载失败'); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, [subject, id]);
  const update = (index: number, patch: Partial<OrganizationScopeAssignment>) => {
    if (settings) setSettings({ ...settings, assignments: settings.assignments.map((row, i) => i === index ? { ...row, ...patch } : row) });
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setBusy(true); setError('');
    try {
      setSettings((await api.saveOrganizationScopes(subject, id, settings)).data);
      await Promise.all([onSaved(), reload()]); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : '范围保存失败'); }
    finally { setBusy(false); }
  };
  return <ManagementDialog title={`组织范围：${name}`} icon={<Shield className="w-5 h-5" />} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={save} className="space-y-4">
      <p className="text-xs text-slate-500 leading-relaxed">范围只关联此对象已有的动作权限。多行按同一动作合并；指定机构不包含下级。空集合表示不授予普通机构访问，不会移除动作权限。高权限授权维护要求全机构范围。</p>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <button type="button" className={buttonClass} disabled={busy} onClick={() => { void load(); }}>重新读取版本</button>
      {settings?.assignments.map((row, index) => <fieldset disabled={busy} key={index} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 p-3 space-y-3">
        <legend className="px-1 text-xs font-semibold text-slate-500">范围 {index + 1}</legend>
        <label className="block">动作权限<select required className={fieldClass} value={row.permissionCode} onChange={event => update(index, { permissionCode: event.target.value })}>
          <option value="">选择已有动作</option>{permissions.map(code => <option key={code} value={code}>{code}</option>)}
        </select></label>
        <label className="block">范围<select className={fieldClass} value={row.scope} onChange={event => update(index, { scope: Number(event.target.value) as OrganizationScopeAssignment['scope'], organizationIds: [] })}>
          <option value={1}>本机构</option><option value={2}>本机构及下级</option><option value={3}>指定机构（不含下级）</option><option value={4}>全部机构</option>
        </select></label>
        {row.scope === 3 && <fieldset className="max-h-40 overflow-auto"><legend>指定机构（至少一个）</legend>
          {access?.organizations.map(option => <label key={option.id} className="flex items-center gap-2 py-1">
            <input type="checkbox" checked={row.organizationIds.includes(option.id)} onChange={event => update(index, {
              organizationIds: event.target.checked ? [...row.organizationIds, option.id] : row.organizationIds.filter(id => id !== option.id),
            })} />{option.name} ({option.code}) {!option.isEffectivelyEnabled ? '（停用）' : ''}
          </label>)}
        </fieldset>}
        <button type="button" className={buttonClass} onClick={() => setSettings({ ...settings, assignments: settings.assignments.filter((_, i) => i !== index) })}>移除此范围</button>
      </fieldset>)}
      <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
        <button type="button" className={buttonClass} disabled={busy || !settings || !permissions.length} onClick={() => {
          if (settings) setSettings({ ...settings, assignments: [...settings.assignments, { permissionCode: permissions[0], scope: 1, organizationIds: [] }] });
        }}>增加范围</button>
        <button type="submit" className={primaryButtonClass} disabled={busy || !settings || settings.assignments.some(row => row.scope === 3 && !row.organizationIds.length)}>{busy ? '处理中…' : '保存完整范围'}</button>
      </div>
    </form>
  </ManagementDialog>;
};
