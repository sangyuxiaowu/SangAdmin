import React, { useEffect, useState } from 'react';
import { Briefcase, Building, ChevronRight, Edit3, Mail, Phone, Plus, Power, Trash2 } from 'lucide-react';
import { api } from '../../../api/client';
import type { OrganizationDto, OrganizationTypeDto, UserDto } from '../../../api/contracts';
import { DEFAULT_AVATAR } from '../../../utils';
import { organizationAppearance } from './OrganizationTree';

export const OrganizationDetails: React.FC<{
  node: OrganizationDto; flat: OrganizationDto[]; types: OrganizationTypeDto[];
  busy: boolean; canReadMembers: boolean; members: React.ReactNode;
  onSelect: (id: string) => void; onCreate?: () => void; onEdit?: () => void;
  onStatus?: () => void; onDelete?: () => void; onChangeLeader?: () => void;
}> = ({ node, flat, types, busy, canReadMembers, members, onSelect, onCreate, onEdit, onStatus, onDelete, onChangeLeader }) => {
  const [tab, setTab] = useState<'info' | 'members' | 'children'>('info');
  const [leader, setLeader] = useState<UserDto | null>(null);
  const [leaderError, setLeaderError] = useState('');
  useEffect(() => {
    setLeader(null); setLeaderError('');
    if (!node.leaderUserId || !canReadMembers) return;
    let active = true;
    void api.getUser(node.leaderUserId)
      .then(response => { if (active) setLeader(response.data); })
      .catch(reason => { if (active) setLeaderError(reason instanceof Error ? reason.message : '负责人资料加载失败'); });
    return () => { active = false; };
  }, [node.id, node.leaderUserId, canReadMembers]);
  let depth = 0;
  let parent = flat.find(item => item.id === node.parentId);
  while (parent) { depth++; parent = flat.find(item => item.id === parent?.parentId); }
  const style = organizationAppearance(depth);
  const Icon = style.icon;
  const tabs = [
    { key: 'info', label: '机构概览与职责', count: null },
    ...(canReadMembers ? [{ key: 'members', label: '直属成员', count: node.memberCount }] : []),
    { key: 'children', label: '下级分支机构', count: node.children.length },
  ] as const;
  const currentTab = tab === 'members' && !canReadMembers ? 'info' : tab;
  return <section className="lg:col-span-7 xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl shadow-sm flex flex-col min-h-[620px] min-w-0">
    <div className="p-6 border-b border-slate-100 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5 min-w-0">
          <div className={`p-3 rounded-2xl border shadow-sm shrink-0 ${style.bg}`}><Icon className={`w-6 h-6 ${style.color}`} /></div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 break-all">{node.name}</h2>
              <span className="text-xs px-2 py-0.5 rounded-full font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{node.code}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${node.isEffectivelyEnabled
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'}`}>
                {node.isEffectivelyEnabled ? '正常运行' : node.isEnabled ? '上级已停用' : '已停用'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-3">
              <span>类型: {types.find(type => type.code === node.typeCode)?.name ?? node.typeCode}</span>
              <span>·</span><span>{node.isRoot ? '根机构 · 始终启用' : `机构自身${node.isEnabled ? '启用' : '停用'}`}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onCreate && <button disabled={busy} onClick={onCreate} className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 rounded-xl text-xs font-semibold flex items-center space-x-1 transition-colors disabled:opacity-50">
            <Plus className="w-3.5 h-3.5" /><span>新增下级</span>
          </button>}
          {onEdit && <button disabled={busy} onClick={onEdit} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center space-x-1 transition-colors disabled:opacity-50">
            <Edit3 className="w-3.5 h-3.5" /><span>编辑</span>
          </button>}
          {onStatus && <button disabled={busy} onClick={onStatus} title={node.isEnabled ? '停用机构' : '启用机构'}
            aria-label={node.isEnabled ? '停用机构' : '启用机构'} className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"><Power className="w-4 h-4" /></button>}
          {onDelete && <button disabled={busy} onClick={onDelete} title="删除机构" aria-label="删除机构" className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors disabled:opacity-50"><Trash2 className="w-4 h-4" /></button>}
        </div>
      </div>
      <div role="tablist" aria-label="机构详情" className="flex items-center gap-4 mt-6 border-b border-slate-100 dark:border-slate-800 -mb-6 overflow-x-auto">
        {tabs.map(item => <button key={item.key} role="tab" aria-selected={currentTab === item.key} onClick={() => setTab(item.key)}
          className={`pb-3 text-xs font-bold transition-all relative flex items-center space-x-1.5 whitespace-nowrap ${currentTab === item.key
            ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400'
            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
          <span>{item.label}</span>{item.count !== null && <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold">{item.count}</span>}
        </button>)}
      </div>
    </div>
    <div role="tabpanel" aria-label={tabs.find(item => item.key === currentTab)?.label} className="p-6 flex-1">
      {currentTab === 'info' && <div className="space-y-6">
        <div className="bg-gradient-to-r from-slate-50 to-indigo-50/30 dark:from-slate-800/60 dark:to-indigo-950/30 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <img src={DEFAULT_AVATAR} alt={leader?.nickname ?? leader?.userName ?? '负责人'} className="w-12 h-12 rounded-full object-cover ring-2 ring-indigo-500/30" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{leader?.nickname ?? leader?.userName ?? (node.leaderUserId ? canReadMembers ? '正在加载负责人…' : '负责人资料受查看权限限制' : '未设置负责人')}</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-medium">机构负责人</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">负责该机构日常行政与人员协调，不自动授予管理权限</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            {leader?.phoneNumber && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-indigo-500" />{leader.phoneNumber}</span>}
            {leader?.email && <span className="flex items-center gap-1 break-all"><Mail className="w-3.5 h-3.5 text-indigo-500 shrink-0" />{leader.email}</span>}
            {onChangeLeader && <button disabled={busy} onClick={onChangeLeader} className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 transition-colors shadow-xs shrink-0 disabled:opacity-50">变更负责人</button>}
          </div>
        </div>
        {leaderError && <p role="alert" className="text-xs text-rose-600">{leaderError}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { label: '上级隶属机构', value: node.isRoot ? '无 (顶级机构)' : flat.find(item => item.id === node.parentId)?.name ?? '上级机构不在当前查看范围' },
            { label: '直属成员人数', value: `${node.memberCount} 名成员` },
            { label: '架构排序权重', value: `Sequence #${node.sortOrder}` },
          ].map(item => <div key={item.label} className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40">
            <span className="text-xs text-slate-400 block mb-1">{item.label}</span>
            <span className={`text-sm font-bold ${item.label === '直属成员人数' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-200'}`}>{item.value}</span>
          </div>)}
        </div>
        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center space-x-1.5"><Briefcase className="w-3.5 h-3.5 text-indigo-500" /><span>机构职责与运营范围</span></h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{node.description || '暂未填写机构职责描述。'}</p>
        </div>
      </div>}
      {currentTab === 'members' && members}
      {currentTab === 'children' && <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">直属下级架构 ({node.children.length})</h3>
          {onCreate && <button disabled={busy} onClick={onCreate} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center space-x-1 transition-colors"><Plus className="w-3.5 h-3.5" /><span>新增子机构</span></button>}
        </div>
        {!node.children.length ? <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
          <Building className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" /><p className="text-xs text-slate-500">当前机构下无直接下级分支</p>
        </div> : <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {node.children.map(child => {
            const childStyle = organizationAppearance(depth + 1);
            const ChildIcon = childStyle.icon;
            return <button key={child.id} onClick={() => onSelect(child.id)} className="p-4 text-left rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-500/60 dark:hover:border-indigo-500/60 bg-white dark:bg-slate-900 cursor-pointer transition-all hover:shadow-md group">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className={`p-2 rounded-xl shrink-0 ${childStyle.bg}`}><ChildIcon className={`w-4 h-4 ${childStyle.color}`} /></div>
                  <div className="min-w-0"><h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 transition-colors truncate">{child.name}</h4>
                    <span className="text-[10px] font-mono text-slate-400">{child.code}</span></div>
                </div>
                <span className="text-xs font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full shrink-0">{child.memberCount}人</span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-500">
                <span>{types.find(type => type.code === child.typeCode)?.name ?? child.typeCode} · {child.isEffectivelyEnabled ? '正常运行' : '不可访问'}</span>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
              </div>
            </button>;
          })}
        </div>}
      </div>}
    </div>
  </section>;
};
