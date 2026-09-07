import React from 'react';
import { Search, Bot, Users, MessageSquare, Pin, CheckCheck, Sparkles, X, Minus, Maximize2, Minimize2 } from 'lucide-react';
import type { ImContact, ImSession } from './types';

interface ImSessionListProps {
  contacts: ImContact[];
  filteredContacts: ImContact[];
  sessions: ImSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  filterTab: 'all' | 'bots' | 'users' | 'groups';
  onFilterTabChange: (tab: 'all' | 'bots' | 'users' | 'groups') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pinnedSessionIds: string[];
  onClose?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
}

export const ImSessionList: React.FC<ImSessionListProps> = ({
  contacts,
  filteredContacts,
  sessions,
  activeSessionId,
  onSelectSession,
  filterTab,
  onFilterTabChange,
  searchQuery,
  onSearchChange,
  pinnedSessionIds,
  onClose,
  onMaximize,
  isMaximized = false
}) => {
  const getSessionMeta = (contactId: string) => {
    return sessions.find(s => s.contactId === contactId);
  };

  const botCount = contacts.filter(c => c.type === 'bot').length;
  const userCount = contacts.filter(c => c.type === 'user').length;
  const groupCount = contacts.filter(c => c.type === 'group').length;

  return (
    <div className="flex flex-col h-full bg-slate-50/80 dark:bg-slate-900/80 border-r border-slate-200/80 dark:border-slate-800/80 w-full sm:w-72 flex-shrink-0 select-none">
      {/* 1. Header Toolbar with macOS Traffic Lights & Branding */}
      <div className="flex-shrink-0 h-11 px-3 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-100/60 dark:bg-slate-900/60 flex items-center justify-between select-none">
        {/* Traffic Lights / macOS-inspired Window Controls */}
        <div className="flex items-center space-x-2.5">
          <div className="flex items-center space-x-1.5 group/traffic py-1">
            {/* Red dot: Close/Hide whole window */}
            <button
              type="button"
              onClick={onClose}
              className="w-3 h-3 rounded-full bg-rose-500/90 hover:bg-rose-600 active:bg-rose-700 flex items-center justify-center transition-all hover:scale-110 shadow-2xs cursor-pointer"
              title="关闭协同窗口 (Esc)"
              aria-label="关闭协同窗口"
            >
              <X className="w-2 h-2 opacity-0 group-hover/traffic:opacity-100 text-white stroke-[3] transition-opacity" />
            </button>
            {/* Yellow dot: Minimize to floating badge */}
            <button
              type="button"
              onClick={onClose}
              className="w-3 h-3 rounded-full bg-amber-400/90 hover:bg-amber-500 active:bg-amber-600 flex items-center justify-center transition-all hover:scale-110 shadow-2xs cursor-pointer"
              title="最小化至右下角浮标"
              aria-label="最小化至右下角浮标"
            >
              <Minus className="w-2 h-2 opacity-0 group-hover/traffic:opacity-100 text-amber-950 stroke-[3] transition-opacity" />
            </button>
            {/* Green dot: Maximize / Restore window */}
            <button
              type="button"
              onClick={onMaximize}
              className="w-3 h-3 rounded-full bg-emerald-500/90 hover:bg-emerald-600 active:bg-emerald-700 flex items-center justify-center transition-all hover:scale-110 shadow-2xs cursor-pointer"
              title={isMaximized ? '还原窗口大小' : '最大化视窗'}
              aria-label={isMaximized ? '还原窗口大小' : '最大化视窗'}
            >
              {isMaximized ? (
                <Minimize2 className="w-2 h-2 opacity-0 group-hover/traffic:opacity-100 text-white stroke-[3] transition-opacity" />
              ) : (
                <Maximize2 className="w-2 h-2 opacity-0 group-hover/traffic:opacity-100 text-white stroke-[3] transition-opacity" />
              )}
            </button>
          </div>

          <span className="h-3 w-px bg-slate-300 dark:bg-slate-700" />

          {/* App Brand & Live Status Indicator */}
          <div className="flex items-center space-x-1.5 min-w-0">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-tight truncate">
              企业协同 IM
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" />
              在线
            </span>
          </div>
        </div>

        {/* Session count */}
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium px-1.5 py-0.5 rounded bg-slate-200/50 dark:bg-slate-800/50">
          {contacts.length} 会话
        </span>
      </div>

      {/* Search & Category Tabs */}
      <div className="p-2.5 border-b border-slate-200/70 dark:border-slate-800/70 space-y-2 bg-slate-50/40 dark:bg-slate-900/40">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="im-search-input"
            type="text"
            placeholder="搜索联系人、AI机器人..."
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 placeholder-slate-400 border border-slate-200 dark:border-slate-700/80 rounded-lg focus:outline-none focus:ring-1.5 focus:ring-indigo-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tab Filters */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-200/60 dark:bg-slate-800/60 rounded-lg text-xs">
          <button
            onClick={() => onFilterTabChange('all')}
            className={`py-1 rounded-md text-[11px] font-medium transition-all ${
              filterTab === 'all'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            全部
          </button>
          <button
            onClick={() => onFilterTabChange('bots')}
            className={`py-1 rounded-md text-[11px] font-medium flex items-center justify-center space-x-1 transition-all ${
              filterTab === 'bots'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Bot className="w-3 h-3 text-indigo-500" />
            <span>智能({botCount})</span>
          </button>
          <button
            onClick={() => onFilterTabChange('users')}
            className={`py-1 rounded-md text-[11px] font-medium flex items-center justify-center space-x-1 transition-all ${
              filterTab === 'users'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-3 h-3 text-emerald-500" />
            <span>同事({userCount})</span>
          </button>
          <button
            onClick={() => onFilterTabChange('groups')}
            className={`py-1 rounded-md text-[11px] font-medium transition-all ${
              filterTab === 'groups'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            全员({groupCount})
          </button>
        </div>
      </div>

      {/* Contact / Session List Items */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/40 custom-scrollbar">
        {filteredContacts.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <Bot className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-xs text-slate-400">未检索到匹配的联系人</p>
          </div>
        ) : (
          filteredContacts.map(contact => {
            const session = getSessionMeta(contact.id);
            const isActive = contact.id === activeSessionId;
            const isPinned = pinnedSessionIds.includes(contact.id);

            return (
              <button
                key={contact.id}
                onClick={() => onSelectSession(contact.id)}
                className={`w-full text-left p-3 flex items-start space-x-2.5 transition-colors relative ${
                  isActive
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                    : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                }`}
              >
                {/* Active Indicator bar */}
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 bg-indigo-600 dark:bg-indigo-500 rounded-r-full" />
                )}

                {/* Avatar with Status Badge */}
                <div className="relative flex-shrink-0">
                  <img
                    src={contact.avatar}
                    alt={contact.name}
                    className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-xs"
                    referrerPolicy="no-referrer"
                    onError={e => {
                      e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name)}&background=6366f1&color=fff&size=128`;
                    }}
                  />
                  {contact.type === 'bot' ? (
                    <span className="absolute -bottom-1 -right-1 p-0.5 bg-indigo-600 text-white rounded-md shadow-xs" title="智能机器人">
                      <Sparkles className="w-2.5 h-2.5" />
                    </span>
                  ) : contact.type === 'group' ? (
                    <span className="absolute -bottom-1 -right-1 p-0.5 bg-amber-500 text-white rounded-md shadow-xs" title="全员频道">
                      <Users className="w-2.5 h-2.5" />
                    </span>
                  ) : (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
                        contact.status === 'online'
                          ? 'bg-emerald-500'
                          : contact.status === 'busy'
                          ? 'bg-rose-500'
                          : 'bg-amber-500'
                      }`}
                    />
                  )}
                </div>

                {/* Info & Last message */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <span className={`text-xs font-semibold truncate ${
                        isActive ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-800 dark:text-slate-200'
                      }`}>
                        {contact.name}
                      </span>
                      {contact.type === 'bot' && (
                        <span className="text-[10px] px-1 py-0.2 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-medium rounded">
                          AI
                        </span>
                      )}
                    </div>
                    {session?.lastMessageTime && (
                      <span className="text-[10px] text-slate-400 flex-shrink-0">
                        {session.lastMessageTime}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 truncate mb-1">
                    {contact.department ? `${contact.department} · ` : ''}{contact.roleTitle}
                  </p>

                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                      {session?.lastMessage || '点击开始沟通...'}
                    </p>

                    <div className="flex items-center space-x-1 flex-shrink-0">
                      {isPinned && (
                        <Pin className="w-2.5 h-2.5 text-amber-500 fill-amber-500 rotate-45" />
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
