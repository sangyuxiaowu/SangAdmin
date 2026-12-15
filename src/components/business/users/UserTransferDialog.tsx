import React, { useState } from 'react';
import { api } from '../../../api/client';
import type { User } from '../../../types';
import { useOrganizationAccess } from '../../../context/OrganizationAccessContext';
import { transferDestinations } from '../../../utils/organizations';
import { ManagementDialog, fieldClass, buttonClass } from '../../common/ManagementDialog';

export const UserTransferDialog: React.FC<{ user: User; onClose: () => void; onSaved: () => Promise<void> }> = ({ user, onClose, onSaved }) => {
  const { access, reload } = useOrganizationAccess();
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const options = transferDestinations(access?.organizations ?? [], access?.permissions['users.transfer'] ?? [], user.organizationId, !!user.isAdministrator);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!user.concurrencyStamp) throw new Error('用户版本缺失，请刷新列表后重试');
      await api.transferUser(user.id, target, user.concurrencyStamp);
      await Promise.all([onSaved(), reload()]); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : '用户调拨失败'); }
    finally { setBusy(false); }
  };
  return <ManagementDialog title={`调拨用户：${user.name}`} onClose={() => { if (!busy) onClose(); }}>
    <form className="space-y-4" onSubmit={submit}>
      <p>原机构：{user.organizationName ?? user.organizationId}</p>
      <p className="text-sm text-slate-500">调拨后撤销旧会话，须重新登录；角色、权限、账号状态和历史业务数据不变。原机构已停用也可按范围调出。</p>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <label className="block">目标机构<select required className={fieldClass} value={target} onChange={event => setTarget(event.target.value)}>
        <option value="">选择有效目标机构</option>{options.map(option => <option key={option.id} value={option.id}>{option.name} ({option.code})</option>)}
      </select></label>
      <button className={buttonClass} type="submit" disabled={busy || !options.length}>{busy ? '调拨中…' : '确认调拨'}</button>
    </form>
  </ManagementDialog>;
};
