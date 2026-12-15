import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { api } from '../../../api/client';
import type { OrganizationDto, OrganizationRequest, OrganizationTypeDto, UserDto } from '../../../api/contracts';
import { useOrganizationAccess } from '../../../context/OrganizationAccessContext';
import { ManagementDialog, fieldClass, buttonClass, primaryButtonClass } from '../../common/ManagementDialog';
import { CustomSelect } from '../../common/CustomSelect';
import { flattenOrganizations, organizationDescendantIds } from '../../../utils/organizations';

export const OrganizationEditor: React.FC<{
  node: OrganizationDto | null; parentId: string | null; tree: OrganizationDto[]; types: OrganizationTypeDto[];
  leaderOnly?: boolean;
  onClose: () => void; onSaved: () => Promise<void>;
}> = ({ node, parentId, tree, types, leaderOnly = false, onClose, onSaved }) => {
  const { access, can } = useOrganizationAccess();
  const [form, setForm] = useState<OrganizationRequest>({
    code: node?.code ?? '', name: node?.name ?? '', typeCode: node?.typeCode ?? types.find(type => type.isEnabled)?.code ?? '',
    parentId: node?.parentId ?? parentId, leaderUserId: node?.leaderUserId ?? null,
    sortOrder: node?.sortOrder ?? 0, description: node?.description ?? '', concurrencyStamp: node?.concurrencyStamp,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState<UserDto[]>([]);
  const [keyword, setKeyword] = useState('');
  const [memberError, setMemberError] = useState('');
  const flat = flattenOrganizations(tree);
  const excluded = node ? organizationDescendantIds(flat, node.id) : new Set<string>();
  const canMove = !!node && !node.isRoot && can('organizations.update', node.parentId) &&
    [...excluded].every(id => can('organizations.update', id));
  const parents = access?.organizations.filter(option => option.isEffectivelyEnabled && !excluded.has(option.id) &&
    can(node ? 'organizations.update' : 'organizations.create', option.id)) ?? [];
  useEffect(() => {
    if (!node || !can('users.read', node.id)) return;
    let active = true;
    const timer = setTimeout(() => {
      void api.queryUsers({ organizationId: node.id, keyword, isEnabled: true, pageIndex: 1, pageSize: 100 })
        .then(response => { if (active) { setMembers(response.data.data); setMemberError(''); } })
        .catch(reason => { if (active) { setMembers([]); setMemberError(reason instanceof Error ? reason.message : '负责人候选加载失败'); } });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [node?.id, keyword]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.typeCode || (!node?.isRoot && !form.parentId)) {
      setError('请选择机构类型和有效的上级隶属节点'); return;
    }
    setSaving(true); setError('');
    try { await api.saveOrganization(node?.id ?? null, form); await onSaved(); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '机构保存失败'); }
    finally { setSaving(false); }
  };
  const parentName = flat.find(item => item.id === parentId)?.name;
  const typeOptions = types.filter(type => type.isEnabled || type.code === node?.typeCode)
    .map(type => ({ value: type.code, label: `${type.name}${type.isEnabled ? '' : '（已停用）'}` }));
  if (form.typeCode && !typeOptions.some(option => option.value === form.typeCode))
    typeOptions.push({ value: form.typeCode, label: form.typeCode });
  const parentOptions = parents.map(option => ({ value: option.id, label: `${option.name} (${option.code})` }));
  if (form.parentId && !parentOptions.some(option => option.value === form.parentId))
    parentOptions.push({ value: form.parentId, label: access?.organizations.find(option => option.id === form.parentId)?.name ?? form.parentId });
  if (node?.isRoot) parentOptions.unshift({ value: '', label: '无 (顶级机构)' });
  const leaderOptions = members.map(user => ({ value: user.id, label: `${user.nickname ?? user.userName} (@${user.userName})` }));
  if (form.leaderUserId && !leaderOptions.some(option => option.value === form.leaderUserId))
    leaderOptions.push({ value: form.leaderUserId, label: `${form.leaderUserId}（当前负责人）` });
  return <ManagementDialog title={leaderOnly ? '变更机构负责人' : node ? '编辑机构节点' : `为【${parentName ?? '所选机构'}】新增下级`}
    icon={leaderOnly ? <UserCheck className="w-5 h-5" /> : undefined} onClose={() => { if (!saving) onClose(); }}>
    <form onSubmit={save} className="space-y-4">
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <fieldset disabled={saving} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {!leaderOnly && <>
          <label className="block sm:col-span-2 text-xs font-bold text-slate-700 dark:text-slate-300">机构/部门名称 <span className="text-rose-500">*</span>
            <input required maxLength={128} placeholder="例如：华东研发中心 / 智能交互组" className={`${fieldClass} mt-1`} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} />
          </label>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">机构唯一编码 <span className="text-rose-500">*</span>
            <input required maxLength={64} pattern={'[a-zA-Z][a-zA-Z0-9_\\-]*'} placeholder="例如：ORG-RD-01" className={`${fieldClass} mt-1 font-mono`} value={form.code} onChange={event => setForm({ ...form, code: event.target.value })} />
          </label>
          <CustomSelect label="机构类型" modalTitle="选择机构类型" value={form.typeCode} onChange={typeCode => setForm({ ...form, typeCode })} options={typeOptions} disabled={saving} />
          <div className="sm:col-span-2"><CustomSelect label="上级隶属节点" modalTitle="选择上级机构" options={parentOptions}
            value={form.parentId ?? ''} onChange={value => setForm({ ...form, parentId: value || null })} disabled={saving || (!!node && !canMove)} /></div>
        </>}
        {node && <fieldset className="space-y-2 sm:col-span-2"><legend className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">负责人（本机构启用成员）</legend>
          {can('users.read', node.id) && <input aria-label="搜索负责人" placeholder="按用户名、姓名或邮箱搜索" className={fieldClass} value={keyword} onChange={event => setKeyword(event.target.value)} />}
          {memberError && <p role="alert" className="text-rose-600">{memberError}</p>}
          <CustomSelect modalTitle="选择负责人" placeholder="不设置负责人" options={[{ value: '', label: '不设置负责人' }, ...leaderOptions]}
            value={form.leaderUserId ?? ''} onChange={value => setForm({ ...form, leaderUserId: value || null })} disabled={saving} />
          {leaderOnly && <p className="text-xs text-slate-500">负责人必须是本机构启用成员；负责人身份不会自动增加管理权限。</p>}
        </fieldset>}
        {!leaderOnly && <>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">排序序号
            <input type="number" step={1} required className={`${fieldClass} mt-1`} value={form.sortOrder} onChange={event => setForm({ ...form, sortOrder: Number(event.target.value) })} />
          </label>
          {node && <div><span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">节点状态</span>
            <span className={`text-xs font-semibold ${node.isEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{node.isEnabled ? '正常启用' : '已停用'}</span>
            <p className="text-[10px] text-slate-400 mt-1">{node.isRoot ? '根机构始终启用' : '启停请使用详情标题栏的独立操作'}</p>
          </div>}
          <label className="block sm:col-span-2 text-xs font-bold text-slate-700 dark:text-slate-300">机构职责描述
            <textarea rows={3} maxLength={500} placeholder="介绍机构核心职责与业务范畴..." className={`${fieldClass} mt-1`} value={form.description ?? ''} onChange={event => setForm({ ...form, description: event.target.value })} />
          </label>
        </>}
      </fieldset>
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-3">
        <button disabled={saving} className={buttonClass} type="button" onClick={onClose}>取消</button>
        <button disabled={saving} className={primaryButtonClass} type="submit">{saving ? '保存中…' : '保存提交'}</button>
      </div>
    </form>
  </ManagementDialog>;
};
