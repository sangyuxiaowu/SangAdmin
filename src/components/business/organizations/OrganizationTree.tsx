import React from 'react';
import { Building2, Building, Layers, Users, ChevronDown, ChevronRight, Edit3, Plus } from 'lucide-react';
import type { OrganizationDto } from '../../../api/contracts';

const appearances = [
  { icon: Building2, color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800' },
  { icon: Building, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800' },
  { icon: Layers, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
  { icon: Users, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' },
];

export const organizationAppearance = (depth: number) => appearances[Math.min(depth, appearances.length - 1)];

export const OrganizationTree: React.FC<{
  nodes: OrganizationDto[]; selectedId: string; expandedIds: string[]; search: string;
  onSelect: (id: string) => void; onExpand: (id: string) => void;
  canCreate: (node: OrganizationDto) => boolean; canEdit: (node: OrganizationDto) => boolean;
  onCreate: (node: OrganizationDto) => void; onEdit: (node: OrganizationDto) => void;
}> = ({ nodes, selectedId, expandedIds, search, onSelect, onExpand, canCreate, canEdit, onCreate, onEdit }) => {
  const renderNode = (node: OrganizationDto, depth: number): React.ReactNode => {
    const expanded = !!search.trim() || expandedIds.includes(node.id);
    const selected = selectedId === node.id;
    const matches = !search.trim() || `${node.name} ${node.code}`.toLowerCase().includes(search.trim().toLowerCase());
    const style = organizationAppearance(depth);
    const Icon = style.icon;
    return <div key={node.id} role="treeitem" aria-selected={selected} aria-expanded={node.children.length ? expanded : undefined}
      aria-label={node.name} className="select-none relative">
      <div tabIndex={0} onClick={() => onSelect(node.id)}
        onKeyDown={event => {
          if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault(); onSelect(node.id);
          }
        }}
        className={`group flex items-center justify-between px-2.5 py-2 my-0.5 rounded-xl cursor-pointer transition-all duration-150 text-xs sm:text-sm ${
          selected ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30 font-semibold' :
            matches ? 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200' : 'opacity-40 hover:opacity-80 text-slate-400'
        }`} style={{ paddingLeft: `${depth * 16 + 8}px` }}>
        <div className="flex items-center space-x-2 min-w-0 flex-1 pr-1">
          {node.children.length ? <button type="button" aria-label={`${expanded ? '折叠' : '展开'}${node.name}`}
            onClick={event => { event.stopPropagation(); onExpand(node.id); }}
            className={`p-1 rounded-md shrink-0 ${selected ? 'hover:bg-indigo-500 text-indigo-100' : 'hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400'}`}>
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button> : <span className="w-5 shrink-0" />}
          <div className={`p-1 rounded-lg shrink-0 ${selected ? 'bg-indigo-500/40 text-white' : `${style.bg} ${style.color}`}`}>
            <Icon className="w-3.5 h-3.5" />
          </div>
          <span className={`font-medium truncate min-w-0 ${!node.isEffectivelyEnabled && !selected ? 'text-slate-400' : ''}`} title={`${node.name} (${node.code})`}>
            {node.name}
          </span>
        </div>
        <div className="flex items-center space-x-1 shrink-0 ml-1">
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
            selected ? 'bg-indigo-500/80 text-white' : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400'
          }`}>{node.memberCount}人</span>
          <div className={`flex items-center space-x-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity ${selected ? 'text-indigo-100' : 'text-slate-400'}`}>
            {canCreate(node) && <button title="添加下级机构" aria-label={`为${node.name}添加下级机构`}
              onClick={event => { event.stopPropagation(); onCreate(node); }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"><Plus className="w-3.5 h-3.5" /></button>}
            {canEdit(node) && <button title="编辑此机构" aria-label={`编辑${node.name}`}
              onClick={event => { event.stopPropagation(); onEdit(node); }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"><Edit3 className="w-3.5 h-3.5" /></button>}
          </div>
        </div>
      </div>
      {!!node.children.length && expanded && <div role="group" className="relative">
        <div className="absolute top-0 bottom-2 w-px bg-slate-200/60 dark:bg-slate-800/60 pointer-events-none" style={{ left: `${depth * 16 + 18}px` }} />
        {node.children.map(child => renderNode(child, depth + 1))}
      </div>}
    </div>;
  };
  return <div role="tree" aria-label="机构目录树">{nodes.map(node => renderNode(node, 0))}</div>;
};
