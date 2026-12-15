import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { OrganizationDto, OrganizationTypeDto, UserDto } from '../api/contracts';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { useOrganizationAccess } from '../context/OrganizationAccessContext';
import { AccessDeniedView } from './AccessDeniedView';
import { OrganizationEditor } from '../components/business/organizations/OrganizationEditor';
import { OrganizationTypes } from '../components/business/organizations/OrganizationTypes';
import { buttonClass, fieldClass } from '../components/common/ManagementDialog';
import { flattenOrganizations, organizationDescendantIds } from '../utils/organizations';

export const OrgManagementView: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { hasPermission, systemMode } = useAuth();
  const { can, reload: reloadAccess } = useOrganizationAccess();
  const { showConfirm } = useModal();
  const [tree, setTree] = useState<OrganizationDto[]>([]);
  const [types, setTypes] = useState<OrganizationTypeDto[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<{ node: OrganizationDto | null; parentId: string | null } | null>(null);
  const [tab, setTab] = useState<'tree' | 'types'>('tree');
  const [members, setMembers] = useState<UserDto[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [memberPage, setMemberPage] = useState(1);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberError, setMemberError] = useState('');
  const flat = flattenOrganizations(tree);
  const selected = flat.find(node => node.id === selectedId);
  const readTypes = hasPermission('organization-types.read');
  const reload = async () => {
    const [nodes, dictionary] = await Promise.all([api.getOrganizations(), readTypes ? api.getOrganizationTypes() : Promise.resolve(null)]);
    setTree(nodes.data); setTypes(dictionary?.data ?? []);
    setSelectedId(previous => flattenOrganizations(nodes.data).some(node => node.id === previous) ? previous : nodes.data[0]?.id ?? '');
    await reloadAccess();
  };
  const perform = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); await reload(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '组织操作失败'); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (systemMode?.organizationEnabled && hasPermission('organizations.read')) void perform(async () => {});
  }, []);
  useEffect(() => { setMemberPage(1); setMemberSearch(''); }, [selectedId]);
  useEffect(() => {
    setMembers([]); setMemberCount(0); setMemberError('');
    if (!selectedId || !can('users.read', selectedId)) return;
    let active = true;
    const timer = setTimeout(() => {
      void api.queryUsers({ organizationId: selectedId, keyword: memberSearch, pageIndex: memberPage, pageSize: 10 })
        .then(response => { if (active) { setMembers(response.data.data); setMemberCount(response.data.count); } })
        .catch(reason => { if (active) setMemberError(reason instanceof Error ? reason.message : '成员加载失败'); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [selectedId, memberPage, memberSearch, tree, can('users.read', selectedId)]);
  if (!systemMode?.organizationEnabled || !hasPermission('organizations.read'))
    return <AccessDeniedView requiredPermission="organizations.read" onNavigate={onNavigate} />;
  const subtreeCovered = (permission: 'organizations.status' | 'organizations.update', node: OrganizationDto) =>
    [...organizationDescendantIds(flat, node.id)].every(id => can(permission, id));
  const renderNode = (node: OrganizationDto): React.ReactNode => {
    const descendants = flattenOrganizations([node]);
    if (search && !descendants.some(item => `${item.name} ${item.code}`.toLowerCase().includes(search.toLowerCase()))) return null;
    return <li key={node.id} className="ml-3 border-l dark:border-slate-700 pl-3 py-1">
      <button className={`text-left rounded-lg p-2 w-full ${selectedId === node.id ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300' : ''}`} onClick={() => setSelectedId(node.id)}>
        {node.name} <span className="text-xs">({node.code}) · {node.memberCount} 人 {node.isRoot ? '· 根机构' : ''} {!node.isEffectivelyEnabled ? '· 无效' : ''}</span>
      </button>
      {!!node.children.length && <ul>{node.children.map(renderNode)}</ul>}
    </li>;
  };
  return <div className="space-y-5">
    <header className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold flex-1">组织机构管理</h1>
      <button className={buttonClass} disabled={busy} onClick={() => { void perform(async () => {}); }}>刷新组织</button>
      <button className={buttonClass} onClick={() => setTab('tree')}>组织树</button>
      {readTypes && <button className={buttonClass} onClick={() => setTab('types')}>类型字典</button>}
    </header>
    {error && <p role="alert" className="text-rose-600">{error}</p>}
    {busy && <p role="status">正在加载或保存…</p>}
    {tab === 'types' ? <OrganizationTypes types={types} onSaved={reload} /> : <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 space-y-3">
        <input aria-label="搜索组织" placeholder="名称或编码" className={fieldClass} value={search} onChange={event => setSearch(event.target.value)} />
        <ul>{tree.map(renderNode)}</ul>{!tree.length && !busy && <p>当前范围内暂无机构。</p>}
      </section>
      {selected && <section className="rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-5">
        <h2 className="text-xl font-bold">{selected.name}</h2>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>编码：{selected.code}</div><div>类型：{types.find(type => type.code === selected.typeCode)?.name ?? selected.typeCode}</div>
          <div>自身状态：{selected.isEnabled ? '启用' : '停用'}</div><div>有效状态：{selected.isEffectivelyEnabled ? '有效' : '不可访问（本机构或上级停用）'}</div>
          <div>直属成员：{selected.memberCount}</div><div>负责人：{members.find(user => user.id === selected.leaderUserId)?.nickname ?? selected.leaderUserId ?? '未设置'}</div>
        </dl><p className="text-sm text-slate-500">{selected.description || '暂无说明'}</p>
        <div className="flex flex-wrap gap-2">
          {can('organizations.create', selected.id) && selected.isEffectivelyEnabled && readTypes &&
            <button disabled={busy} className={buttonClass} onClick={() => setEditor({ node: null, parentId: selected.id })}>新增下级</button>}
          {can('organizations.update', selected.id) && <button disabled={busy} className={buttonClass} onClick={() => setEditor({ node: selected, parentId: selected.parentId })}>编辑机构</button>}
          {!selected.isRoot && subtreeCovered('organizations.status', selected) && <button disabled={busy} className={buttonClass} onClick={() => showConfirm({
            title: selected.isEnabled ? '停用机构' : '启用机构', type: 'warning',
            message: selected.isEnabled ? '停用后，本机构及下级成员将无法访问系统，已有会话被撤销。确认继续？' : '启用不会恢复已撤销会话，成员须重新登录。',
            onConfirm: () => perform(() => api.setOrganizationStatus(selected, !selected.isEnabled)),
          })}>{selected.isEnabled ? '停用机构' : '启用机构'}</button>}
          {!selected.isRoot && !selected.children.length && selected.memberCount === 0 && can('organizations.delete', selected.id) &&
            <button disabled={busy} className={buttonClass} onClick={() => showConfirm({ title: '删除机构', message: `确认删除 ${selected.name}？指定范围仍引用此机构时服务端会拒绝删除。`, type: 'danger',
              onConfirm: () => perform(() => api.deleteOrganization(selected)) })}>删除机构</button>}
        </div>
        {can('users.read', selected.id) && <section className="space-y-3"><h3 className="font-bold">直属成员</h3>
          <input aria-label="搜索直属成员" className={fieldClass} placeholder="用户名、姓名、邮箱或手机号" value={memberSearch} onChange={event => { setMemberSearch(event.target.value); setMemberPage(1); }} />
          {memberError && <p role="alert" className="text-rose-600">{memberError}</p>}
          <ul>{members.map(user => <li key={user.id} className="py-2 border-b dark:border-slate-700">{user.nickname ?? user.userName} (@{user.userName}) · {user.isEnabled ? '启用' : '停用'}</li>)}</ul>
          <div className="flex items-center gap-3"><button className={buttonClass} disabled={memberPage === 1} onClick={() => setMemberPage(page => page - 1)}>上一页</button>
            <span>{memberCount} 人 · 第 {memberPage} 页</span><button className={buttonClass} disabled={memberPage * 10 >= memberCount} onClick={() => setMemberPage(page => page + 1)}>下一页</button></div>
          <button className={buttonClass} onClick={() => onNavigate('/users')}>前往用户管理进行独立调拨</button>
        </section>}
      </section>}
    </div>}
    {editor && <OrganizationEditor node={editor.node} parentId={editor.parentId} tree={tree} types={types} onClose={() => setEditor(null)} onSaved={reload} />}
  </div>;
};
