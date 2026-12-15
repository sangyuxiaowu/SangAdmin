import React from 'react';
import { Search, UserPlus, Users } from 'lucide-react';
import type { UserDto } from '../../../api/contracts';
import { DEFAULT_AVATAR } from '../../../utils';
import { buttonClass, fieldClass } from '../../common/ManagementDialog';

export const OrganizationMembers: React.FC<{
  name: string; members: UserDto[]; total: number; page: number; keyword: string; error: string; loading: boolean;
  onSearch: (value: string) => void; onPage: (page: number) => void;
  onTransfer?: () => void; onSetLeader?: (user: UserDto) => void;
}> = ({ name, members, total, page, keyword, error, loading, onSearch, onPage, onTransfer, onSetLeader }) =>
  <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">归属于【{name}】的系统账号 ({total})</h3>
      {onTransfer && <button onClick={onTransfer} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center space-x-1 transition-colors shadow-sm"><UserPlus className="w-3.5 h-3.5" /><span>划拨人员入本机构</span></button>}
    </div>
    <div className="relative">
      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input aria-label="搜索直属成员" placeholder="搜索用户名、姓名、邮箱或手机号..." className={`${fieldClass} pl-8`} value={keyword} onChange={event => onSearch(event.target.value)} />
    </div>
    {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
    {loading ? <p role="status" className="py-12 text-center text-xs text-slate-500">正在加载直属成员…</p> :
      !members.length ? <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
        <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
        <p className="text-xs text-slate-500">{keyword ? '没有匹配的直属账号' : '当前机构下暂无归属账号'}</p>
        {onTransfer && !keyword && <button onClick={onTransfer} className="mt-3 text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">从其他机构调入人员</button>}
      </div> : <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold border-b border-slate-200/60 dark:border-slate-800">
            <tr><th className="py-2.5 px-3">姓名 / 账号</th><th className="py-2.5 px-3">账号状态</th><th className="py-2.5 px-3">角色权限</th><th className="py-2.5 px-3">联系电话</th>{onSetLeader && <th className="py-2.5 px-3 text-right">操作</th>}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {members.map(user => <tr key={user.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
              <td className="py-2.5 px-3"><div className="flex items-center space-x-2.5">
                <img src={DEFAULT_AVATAR} alt={user.nickname ?? user.userName} className="w-7 h-7 rounded-full object-cover" />
                <div><span className="font-bold text-slate-800 dark:text-slate-200 block">{user.nickname ?? user.userName}</span><span className="text-[10px] text-slate-400 font-mono">@{user.userName}</span></div>
              </div></td>
              <td className={`py-2.5 px-3 ${user.isEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{user.isEnabled ? '启用' : '停用'}</td>
              <td className="py-2.5 px-3"><div className="flex flex-wrap gap-1">{user.roles.length ? user.roles.map(role =>
                <span key={role.id} className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800">{role.displayName || role.name}</span>) : <span className="text-slate-400">未分配角色</span>}</div></td>
              <td className="py-2.5 px-3 text-slate-500 font-mono">{user.phoneNumber || '未绑定'}</td>
              {onSetLeader && <td className="py-2.5 px-3 text-right">{user.isEnabled && <button onClick={() => onSetLeader(user)} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold">设为负责人</button>}</td>}
            </tr>)}
          </tbody>
        </table>
      </div>}
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
      <span>共 {total} 人 · 第 {page} / {Math.max(1, Math.ceil(total / 10))} 页</span>
      <div className="flex items-center gap-2">
        <button className={buttonClass} disabled={loading || page === 1} onClick={() => onPage(page - 1)}>上一页</button>
        <button className={buttonClass} disabled={loading || page * 10 >= total} onClick={() => onPage(page + 1)}>下一页</button>
      </div>
    </div>
  </div>;
