import React, { useState } from 'react';
import { api } from '../../../api/client';
import type { OrganizationTypeDto } from '../../../api/contracts';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';
import { buttonClass, fieldClass } from '../../common/ManagementDialog';

export const OrganizationTypes: React.FC<{ types: OrganizationTypeDto[]; onSaved: () => Promise<void> }> = ({ types, onSaved }) => {
  const { hasPermission } = useAuth();
  const { showConfirm } = useModal();
  const [editing, setEditing] = useState<OrganizationTypeDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const mutate = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); await onSaved(); setEditing(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '字典操作失败'); }
    finally { setBusy(false); }
  };
  return <section className="space-y-4">
    <div className="flex items-center justify-between"><h2 className="font-bold">组织类型字典</h2>
      {hasPermission('organization-types.create') && <button className={buttonClass} disabled={busy} onClick={() => { setCreating(true); setEditing({ code: '', name: '', isEnabled: true }); }}>新增类型</button>}
    </div>
    <p className="text-sm text-slate-500">类型停用不影响现有机构，仅禁止新增机构或改用此类型。被引用的类型不能删除。</p>
    {error && <p role="alert" className="text-rose-600">{error}</p>}
    {types.map(type => <div key={type.code} className="flex items-center gap-3 border-b dark:border-slate-700 py-2">
      <span className="flex-1">{type.name} <code>{type.code}</code> {type.isEnabled ? '' : '（已停用）'}</span>
      {hasPermission('organization-types.update') && <button disabled={busy} className={buttonClass} onClick={() => { setCreating(false); setEditing({ ...type }); }}>编辑类型</button>}
      {hasPermission('organization-types.delete') && <button disabled={busy} className={buttonClass} onClick={() => showConfirm({
        title: '删除类型', message: `确认删除 ${type.name}？已被机构引用的类型无法删除。`, type: 'danger',
        onConfirm: () => mutate(() => api.deleteOrganizationType(type.code)),
      })}>删除类型</button>}
    </div>)}
    {editing && <form className="space-y-3 rounded-xl border p-4" onSubmit={event => { event.preventDefault(); void mutate(() => api.saveOrganizationType(editing, creating)); }}>
      <label className="block">类型编码<input required pattern={'[a-zA-Z][a-zA-Z0-9_\\-]*'} maxLength={64} disabled={!creating || busy} className={fieldClass} value={editing.code} onChange={event => setEditing({ ...editing, code: event.target.value })} /></label>
      <label className="block">类型名称<input required maxLength={64} className={fieldClass} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={editing.isEnabled} onChange={event => setEditing({ ...editing, isEnabled: event.target.checked })} />启用类型</label>
      <button disabled={busy} className={buttonClass} type="submit">保存类型</button>
      <button disabled={busy} className={buttonClass} type="button" onClick={() => setEditing(null)}>取消</button>
    </form>}
  </section>;
};
