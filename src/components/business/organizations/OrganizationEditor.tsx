import React, { useEffect, useState } from 'react';
import { api } from '../../../api/client';
import type { OrganizationDto, OrganizationRequest, OrganizationTypeDto, UserDto } from '../../../api/contracts';
import { useOrganizationAccess } from '../../../context/OrganizationAccessContext';
import { ManagementDialog, fieldClass, buttonClass } from '../../common/ManagementDialog';
import { flattenOrganizations, organizationDescendantIds } from '../../../utils/organizations';

export const OrganizationEditor: React.FC<{
  node: OrganizationDto | null; parentId: string | null; tree: OrganizationDto[]; types: OrganizationTypeDto[];
  onClose: () => void; onSaved: () => Promise<void>;
}> = ({ node, parentId, tree, types, onClose, onSaved }) => {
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
    event.preventDefault(); setSaving(true); setError('');
    try { await api.saveOrganization(node?.id ?? null, form); await onSaved(); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '机构保存失败'); }
    finally { setSaving(false); }
  };
  return <ManagementDialog title={node ? '编辑机构' : '新增下级机构'} onClose={() => { if (!saving) onClose(); }}>
    <form onSubmit={save} className="space-y-4">
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <label className="block">机构编码<input required maxLength={64} pattern={'[a-zA-Z][a-zA-Z0-9_\\-]*'} className={fieldClass} value={form.code} onChange={event => setForm({ ...form, code: event.target.value })} /></label>
      <label className="block">机构名称<input required maxLength={128} className={fieldClass} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
      <label className="block">机构类型<select required className={fieldClass} value={form.typeCode} onChange={event => setForm({ ...form, typeCode: event.target.value })}>
        <option value="">选择类型</option>
        {!types.some(type => type.code === form.typeCode) && form.typeCode && <option value={form.typeCode}>{form.typeCode}</option>}
        {types.filter(type => type.isEnabled || type.code === node?.typeCode).map(type => <option key={type.code} value={type.code}>{type.name}{type.isEnabled ? '' : '（已停用）'}</option>)}
      </select></label>
      <label className="block">上级机构<select required={!node?.isRoot} disabled={!!node && !canMove} className={fieldClass} value={form.parentId ?? ''} onChange={event => setForm({ ...form, parentId: event.target.value || null })}>
        <option value="">{node?.isRoot ? '根机构无上级' : '选择上级机构'}</option>
        {form.parentId && !parents.some(option => option.id === form.parentId) && <option value={form.parentId}>{access?.organizations.find(option => option.id === form.parentId)?.name ?? form.parentId}</option>}
        {parents.map(option => <option key={option.id} value={option.id}>{option.name} ({option.code})</option>)}
      </select></label>
      {node && <fieldset className="space-y-2"><legend>负责人（本机构启用成员）</legend>
        {can('users.read', node.id) && <input aria-label="搜索负责人" placeholder="按用户名、姓名或邮箱搜索" className={fieldClass} value={keyword} onChange={event => setKeyword(event.target.value)} />}
        {memberError && <p role="alert" className="text-rose-600">{memberError}</p>}
        <select aria-label="负责人" className={fieldClass} value={form.leaderUserId ?? ''} onChange={event => setForm({ ...form, leaderUserId: event.target.value || null })}>
          <option value="">不设置负责人</option>
          {form.leaderUserId && !members.some(user => user.id === form.leaderUserId) && <option value={form.leaderUserId}>{form.leaderUserId}（当前负责人）</option>}
          {members.map(user => <option key={user.id} value={user.id}>{user.nickname ?? user.userName} (@{user.userName})</option>)}
        </select>
      </fieldset>}
      <label className="block">排序<input type="number" step={1} required className={fieldClass} value={form.sortOrder} onChange={event => setForm({ ...form, sortOrder: Number(event.target.value) })} /></label>
      <label className="block">说明<textarea maxLength={500} className={fieldClass} value={form.description ?? ''} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
      <button disabled={saving} className={buttonClass} type="submit">{saving ? '保存中…' : '保存机构'}</button>
    </form>
  </ManagementDialog>;
};
