import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api } from '../../../api/client';
import type { User } from '../../../types';
import { useOrganizationAccess } from '../../../context/OrganizationAccessContext';
import { transferDestinations } from '../../../utils/organizations';
import { ManagementDialog, buttonClass, primaryButtonClass } from '../../common/ManagementDialog';
import { CustomSelect } from '../../common/CustomSelect';

export const UserTransferDialog: React.FC<{ user: User; onClose: () => void; onSaved: () => Promise<void> }> = ({ user, onClose, onSaved }) => {
  const { access, reload } = useOrganizationAccess();
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const options = transferDestinations(access?.organizations ?? [], access?.permissions['users.transfer'] ?? [], user.organizationId, !!user.isAdministrator);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!options.some(option => option.id === target)) throw new Error('请选择有效的目标机构');
      if (!user.concurrencyStamp) throw new Error('用户版本缺失，请刷新列表后重试');
      await api.transferUser(user.id, target, user.concurrencyStamp);
      await Promise.all([onSaved(), reload()]); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : '用户调拨失败'); }
    finally { setBusy(false); }
  };
  return <ManagementDialog title={`调拨用户：${user.name}`} icon={<UserPlus className="w-5 h-5" />} onClose={() => { if (!busy) onClose(); }}>
    <form className="space-y-4" onSubmit={submit}>
      <p>原机构：{user.organizationName ?? user.organizationId}</p>
      <p className="text-xs text-slate-500 leading-relaxed">调拨后撤销旧会话，须重新登录；角色、权限、账号状态和历史业务数据不变。原机构已停用也可按范围调出。</p>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <CustomSelect label="目标机构" modalTitle="选择目标机构" placeholder="选择有效目标机构" value={target} onChange={setTarget} disabled={busy}
        options={options.map(option => ({ value: option.id, label: `${option.name} (${option.code})` }))} />
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-3">
        <button className={buttonClass} type="button" disabled={busy} onClick={onClose}>取消</button>
        <button className={primaryButtonClass} type="submit" disabled={busy || !target}>{busy ? '调拨中…' : '确认调拨'}</button>
      </div>
    </form>
  </ManagementDialog>;
};
