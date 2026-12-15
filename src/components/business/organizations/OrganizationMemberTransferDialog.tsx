import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api } from '../../../api/client';
import type { OrganizationDto, UserDto } from '../../../api/contracts';
import { useOrganizationAccess } from '../../../context/OrganizationAccessContext';
import { CustomSelect } from '../../common/CustomSelect';
import { ManagementDialog, fieldClass, buttonClass, primaryButtonClass } from '../../common/ManagementDialog';

export const OrganizationMemberTransferDialog: React.FC<{
  node: OrganizationDto; onClose: () => void; onSaved: () => Promise<void>;
}> = ({ node, onClose, onSaved }) => {
  const { can } = useOrganizationAccess();
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [users, setUsers] = useState<UserDto[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    setUsers([]); setSelectedId(''); setError(''); setLoading(true);
    const timer = setTimeout(() => {
      void api.queryUsers({ keyword, pageIndex: page, pageSize: 10 })
        .then(response => {
          if (active) {
            setUsers(response.data.data.filter(user => user.organizationId !== node.id && !user.isAdministrator && can('users.transfer', user.organizationId)));
            setTotal(response.data.count);
          }
        })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : '人员候选加载失败'); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [node.id, keyword, page]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const user = users.find(user => user.id === selectedId);
    if (!user) { setError('请选择当前候选中的账号'); return; }
    setSaving(true); setError('');
    try { await api.transferUser(user.id, node.id, user.concurrencyStamp); await onSaved(); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '人员调入失败'); }
    finally { setSaving(false); }
  };
  return <ManagementDialog title={`调入人员到【${node.name}】`} icon={<UserPlus className="w-5 h-5" />} onClose={() => { if (!saving) onClose(); }}>
    <form onSubmit={save} className="space-y-4">
      <p className="text-xs text-slate-500 leading-relaxed">从有权查看的账号中选择，原机构和目标机构都必须在调拨范围内。调拨后撤销该成员旧会话，不改变角色、权限与账号启停状态。</p>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <fieldset disabled={saving} className="space-y-3">
        <label className="block font-semibold text-slate-700 dark:text-slate-300">搜索调入人员
          <input className={`${fieldClass} mt-1.5`} placeholder="用户名、姓名、邮箱或手机号" value={keyword} onChange={event => { setKeyword(event.target.value); setPage(1); }} />
        </label>
        <CustomSelect label="选择要调入的员工账号" modalTitle="选择调入人员" value={selectedId} onChange={setSelectedId} disabled={loading}
          placeholder={loading ? '正在加载候选…' : '选择要调入的员工账号...'}
          options={users.map(user => ({ value: user.id, label: `${user.nickname ?? user.userName} (@${user.userName})`, description: `目前所在: ${user.organizationName ?? user.organizationId}` }))} />
        {!loading && !users.length && <p className="text-xs text-slate-500">本页没有符合调拨条件的账号，可搜索人员或切换下一页。</p>}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>账号查询第 {page} / {Math.max(1, Math.ceil(total / 10))} 页</span>
          <div className="flex gap-2"><button type="button" className={buttonClass} disabled={loading || page === 1} onClick={() => setPage(page - 1)}>上一页</button>
            <button type="button" className={buttonClass} disabled={loading || page * 10 >= total} onClick={() => setPage(page + 1)}>下一页</button></div>
        </div>
      </fieldset>
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-3">
        <button type="button" className={buttonClass} disabled={saving} onClick={onClose}>取消</button>
        <button type="submit" className={primaryButtonClass} disabled={saving || loading || !selectedId}>{saving ? '调入中…' : '确认调入'}</button>
      </div>
    </form>
  </ManagementDialog>;
};
