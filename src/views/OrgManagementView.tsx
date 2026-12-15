import React, { useEffect, useRef, useState } from 'react';
import { Building2, FolderTree, Plus, RefreshCw, Search, Settings2, X } from 'lucide-react';
import { api } from '../api/client';
import type { OrganizationDto, OrganizationTypeDto, UserDto } from '../api/contracts';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { useOrganizationAccess } from '../context/OrganizationAccessContext';
import { AccessDeniedView } from './AccessDeniedView';
import { OrganizationEditor } from '../components/business/organizations/OrganizationEditor';
import { OrganizationTypes } from '../components/business/organizations/OrganizationTypes';
import { OrganizationTree } from '../components/business/organizations/OrganizationTree';
import { OrganizationDetails } from '../components/business/organizations/OrganizationDetails';
import { OrganizationMembers } from '../components/business/organizations/OrganizationMembers';
import { OrganizationMemberTransferDialog } from '../components/business/organizations/OrganizationMemberTransferDialog';
import { flattenOrganizations, organizationDescendantIds } from '../utils/organizations';

export const OrgManagementView: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { hasPermission, systemMode } = useAuth();
  const { can, reload: reloadAccess } = useOrganizationAccess();
  const { showConfirm } = useModal();
  const initialized = useRef(false);
  const [tree, setTree] = useState<OrganizationDto[]>([]);
  const [types, setTypes] = useState<OrganizationTypeDto[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<{ node: OrganizationDto | null; parentId: string | null; leaderOnly?: boolean } | null>(null);
  const [showTypes, setShowTypes] = useState(false);
  const [transferTarget, setTransferTarget] = useState<OrganizationDto | null>(null);
  const [members, setMembers] = useState<UserDto[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [memberPage, setMemberPage] = useState(1);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberError, setMemberError] = useState('');
  const [membersLoading, setMembersLoading] = useState(false);
  const flat = flattenOrganizations(tree);
  const selected = flat.find(node => node.id === selectedId);
  const readTypes = hasPermission('organization-types.read');
  const canCreate = (node: OrganizationDto) => !busy && can('organizations.create', node.id) && node.isEffectivelyEnabled && readTypes;
  const createParent = selected && canCreate(selected) ? selected : flat.find(canCreate);
  const reload = async () => {
    const [nodes, dictionary] = await Promise.all([api.getOrganizations(), readTypes ? api.getOrganizationTypes() : Promise.resolve(null)]);
    const loaded = flattenOrganizations(nodes.data);
    setTree(nodes.data); setTypes(dictionary?.data ?? []);
    setSelectedId(previous => loaded.some(node => node.id === previous) ? previous : nodes.data[0]?.id ?? '');
    if (!initialized.current) { setExpandedIds(loaded.map(node => node.id)); initialized.current = true; }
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
    setMembers([]); setMemberCount(0); setMemberError(''); setMembersLoading(false);
    if (!selectedId || !can('users.read', selectedId)) return;
    let active = true;
    setMembersLoading(true);
    const timer = setTimeout(() => {
      void api.queryUsers({ organizationId: selectedId, keyword: memberSearch, pageIndex: memberPage, pageSize: 10 })
        .then(response => { if (active) { setMembers(response.data.data); setMemberCount(response.data.count); } })
        .catch(reason => { if (active) setMemberError(reason instanceof Error ? reason.message : '成员加载失败'); })
        .finally(() => { if (active) setMembersLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [selectedId, memberPage, memberSearch, tree, can('users.read', selectedId)]);
  if (!systemMode?.organizationEnabled || !hasPermission('organizations.read'))
    return <AccessDeniedView requiredPermission="organizations.read" onNavigate={onNavigate} />;
  const subtreeCovered = (permission: 'organizations.status', node: OrganizationDto) =>
    [...organizationDescendantIds(flat, node.id)].every(id => can(permission, id));
  const openCreate = (node: OrganizationDto) => setEditor({ node: null, parentId: node.id });
  const openEdit = (node: OrganizationDto) => setEditor({ node, parentId: node.parentId });
  const changeStatus = (node: OrganizationDto) => showConfirm({
    title: node.isEnabled ? '停用机构' : '启用机构', type: 'warning',
    message: node.isEnabled ? '停用后，本机构及下级成员将无法访问系统，已有会话被撤销。确认继续？' : '启用不会恢复已撤销会话，成员须重新登录。',
    onConfirm: () => perform(() => api.setOrganizationStatus(node, !node.isEnabled)),
  });
  const remove = (node: OrganizationDto) => showConfirm({
    title: '确认移除机构节点？', message: `即将移除【${node.name}】（编码：${node.code}）。此操作不可恢复；机构有成员、下级或仍被指定范围引用时，服务端会拒绝删除。`, type: 'danger',
    onConfirm: () => perform(() => api.deleteOrganization(node)),
  });
  const setLeader = (node: OrganizationDto, user: UserDto) => {
    void perform(() => api.saveOrganization(node.id, {
      code: node.code, name: node.name, typeCode: node.typeCode, parentId: node.parentId,
      sortOrder: node.sortOrder, description: node.description, concurrencyStamp: node.concurrencyStamp, leaderUserId: user.id,
    }));
  };
  return <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
      <div className="absolute -right-8 -bottom-8 w-48 h-48 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl"><FolderTree className="w-6 h-6" /></div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
                组织机构树架构管理
                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-medium border border-indigo-200/60 dark:border-indigo-800/60">多层级树状建模</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">可视层级化组织架构树配置，支持机构新增/迁移、负责人变更与直属成员划拨。</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden sm:flex items-center space-x-4 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs shrink-0">
            <div><span className="text-slate-400 block text-[10px]">可见机构总数</span><span className="font-bold text-slate-800 dark:text-slate-200">{flat.length} 个</span></div>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
            <div><span className="text-slate-400 block text-[10px]">直属成员合计</span><span className="font-bold text-indigo-600 dark:text-indigo-400">{flat.reduce((sum, node) => sum + node.memberCount, 0)} 人</span></div>
          </div>
          <button aria-label="刷新组织" title="刷新组织" disabled={busy} onClick={() => { void perform(async () => {}); }}
            className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"><RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /></button>
          {readTypes && <button aria-label="类型字典" title="组织类型字典" onClick={() => setShowTypes(true)}
            className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"><Settings2 className="w-4 h-4" /></button>}
          {createParent && <button onClick={() => openCreate(createParent)} title={`在【${createParent.name}】下新建机构`}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-500/20 flex items-center space-x-1.5 transition-all shrink-0"><Plus className="w-4 h-4" /><span>新建机构</span></button>}
        </div>
      </div>
    </div>
    {error && <p role="alert" className="px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    {busy && <p role="status" className="text-xs text-slate-500">正在加载或保存…</p>}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl shadow-sm flex flex-col min-h-[620px] min-w-0">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2"><Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /><span className="text-sm font-bold text-slate-800 dark:text-slate-200">机构目录树</span></div>
          <div className="flex items-center space-x-1">
            <button onClick={() => setExpandedIds(flat.map(node => node.id))} title="展开全部节点" className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">展开</button>
            <button onClick={() => setExpandedIds([])} title="折叠全部节点" className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">折叠</button>
          </div>
        </div>
        <div className="p-3 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-950/50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="搜索组织" value={search} onChange={event => setSearch(event.target.value)} placeholder="搜索机构名称或编码..."
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400" />
            {search && <button aria-label="清空机构搜索" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="w-3.5 h-3.5" /></button>}
          </div>
        </div>
        <div className="p-2 overflow-y-auto max-h-[520px] custom-scrollbar flex-1">
          <OrganizationTree nodes={tree} selectedId={selectedId} expandedIds={expandedIds} search={search}
            onSelect={setSelectedId} onExpand={id => setExpandedIds(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id])}
            canCreate={canCreate} canEdit={node => !busy && can('organizations.update', node.id)} onCreate={openCreate} onEdit={openEdit} />
          {!tree.length && !busy && <p className="py-12 text-center text-xs text-slate-500">当前范围内暂无机构。</p>}
        </div>
      </section>
      {selected && <OrganizationDetails node={selected} flat={flat} types={types} busy={busy} canReadMembers={can('users.read', selected.id)} onSelect={setSelectedId}
        onCreate={canCreate(selected) ? () => openCreate(selected) : undefined}
        onEdit={can('organizations.update', selected.id) ? () => openEdit(selected) : undefined}
        onStatus={!selected.isRoot && subtreeCovered('organizations.status', selected) ? () => changeStatus(selected) : undefined}
        onDelete={!selected.isRoot && !selected.children.length && selected.memberCount === 0 && can('organizations.delete', selected.id) ? () => remove(selected) : undefined}
        onChangeLeader={can('organizations.update', selected.id) ? () => setEditor({ node: selected, parentId: selected.parentId, leaderOnly: true }) : undefined}
        members={<OrganizationMembers name={selected.name} members={members} total={memberCount} page={memberPage} keyword={memberSearch} error={memberError} loading={membersLoading}
          onSearch={value => { setMemberSearch(value); setMemberPage(1); }} onPage={setMemberPage}
          onSetLeader={!busy && can('organizations.update', selected.id) ? user => setLeader(selected, user) : undefined}
          onTransfer={can('users.transfer', selected.id) && selected.isEffectivelyEnabled ? () => setTransferTarget(selected) : undefined} />}
      />}
    </div>
    {editor && <OrganizationEditor node={editor.node} parentId={editor.parentId} tree={tree} types={types} leaderOnly={editor.leaderOnly} onClose={() => setEditor(null)} onSaved={reload} />}
    {transferTarget && <OrganizationMemberTransferDialog node={transferTarget} onClose={() => setTransferTarget(null)} onSaved={reload} />}
    {showTypes && <OrganizationTypes types={types} onSaved={reload} onClose={() => setShowTypes(false)} />}
  </div>;
};
