import React, { useState } from 'react';
import { Edit3, Layers, Plus, Settings2, Trash2 } from 'lucide-react';
import { api } from '../../../api/client';
import type { OrganizationTypeDto } from '../../../api/contracts';
import { useAuth } from '../../../context/AuthContext';
import { ManagementDialog, buttonClass, fieldClass, primaryButtonClass } from '../../common/ManagementDialog';

export const OrganizationTypes: React.FC<{ types: OrganizationTypeDto[]; onSaved: () => Promise<void>; onClose: () => void }> = ({ types, onSaved, onClose }) => {
  const { hasPermission } = useAuth();
  const [editing, setEditing] = useState<OrganizationTypeDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<OrganizationTypeDto | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const mutate = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); await onSaved(); setEditing(null); setDeleting(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '字典操作失败'); }
    finally { setBusy(false); }
  };
  return <ManagementDialog title="组织类型字典" icon={<Settings2 className="w-5 h-5" />} onClose={() => { if (!busy) onClose(); }}><section className="space-y-4">
    <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">可配置机构类型 · {types.length} 项</h3>
      {hasPermission('organization-types.create') && <button className={primaryButtonClass} disabled={busy} onClick={() => { setCreating(true); setEditing({ code: '', name: '', isEnabled: true }); }}><Plus className="w-3.5 h-3.5" />新增类型</button>}
    </div>
    <p className="text-xs text-slate-500 leading-relaxed">类型停用不影响现有机构，仅禁止新增机构或改用此类型。被引用的类型不能删除。</p>
    {error && <p role="alert" className="text-rose-600">{error}</p>}
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
    {types.map(type => <div key={type.code} className="flex items-center gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
      <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400"><Layers className="w-4 h-4" /></div>
      <div className="flex-1 min-w-0"><span className="block text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{type.name}</span><code className="text-[10px] text-slate-400">{type.code}</code></div>
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${type.isEnabled ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>{type.isEnabled ? '启用' : '停用'}</span>
      {hasPermission('organization-types.update') && <button title="编辑类型" aria-label={`编辑类型${type.name}`} disabled={busy} className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60" onClick={() => { setCreating(false); setEditing({ ...type }); }}><Edit3 className="w-3.5 h-3.5" /></button>}
      {hasPermission('organization-types.delete') && <button title="删除类型" aria-label={`删除类型${type.name}`} disabled={busy} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60" onClick={() => setDeleting(type)}><Trash2 className="w-3.5 h-3.5" /></button>}
    </div>)}
    </div>
    {deleting && <div role="alert" className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/30 space-y-3">
      <p className="text-xs text-rose-600 dark:text-rose-400">确认删除【{deleting.name}】？已被机构引用的类型无法删除。</p>
      <div className="flex items-center justify-end gap-3">
        <button type="button" disabled={busy} className={buttonClass} onClick={() => setDeleting(null)}>取消删除</button>
        <button type="button" disabled={busy} className="px-3 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl disabled:opacity-50" onClick={() => { void mutate(() => api.deleteOrganizationType(deleting.code)); }}>确认删除类型</button>
      </div>
    </div>}
    {editing && <form className="space-y-4 rounded-2xl border border-indigo-200/60 dark:border-indigo-800/60 bg-slate-50/50 dark:bg-slate-800/30 p-4" onSubmit={event => { event.preventDefault(); void mutate(() => api.saveOrganizationType(editing, creating)); }}>
      <label className="block font-bold text-slate-700 dark:text-slate-300">类型编码<input required pattern={'[a-zA-Z][a-zA-Z0-9_\\-]*'} maxLength={64} disabled={!creating || busy} className={`${fieldClass} mt-1.5 font-mono`} value={editing.code} onChange={event => setEditing({ ...editing, code: event.target.value })} /></label>
      <label className="block font-bold text-slate-700 dark:text-slate-300">类型名称<input required maxLength={64} disabled={busy} className={`${fieldClass} mt-1.5`} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
      <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><input type="checkbox" disabled={busy} className="accent-indigo-600" checked={editing.isEnabled} onChange={event => setEditing({ ...editing, isEnabled: event.target.checked })} />启用类型</label>
      <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-700 pt-3">
        <button disabled={busy} className={buttonClass} type="button" onClick={() => setEditing(null)}>取消</button>
        <button disabled={busy} className={primaryButtonClass} type="submit">保存类型</button>
      </div>
    </form>}
  </section></ManagementDialog>;
};
