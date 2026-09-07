import React, { useRef, useEffect } from 'react';
import { 
  Volume2, VolumeX, Trash2, Pin, Info, Sparkles, 
  Copy, Reply, Check, CornerDownRight, ExternalLink, ArrowRight,
  ChevronLeft, X
} from 'lucide-react';
import type { ImContact, ImMessage, ImActionOption } from './types';

interface ImChatWindowProps {
  contact: ImContact;
  messages: ImMessage[];
  isTyping: boolean;
  isMuted: boolean;
  isPinned: boolean;
  onToggleMute: () => void;
  onTogglePin: () => void;
  onClearHistory: () => void;
  onDeleteMessage: (msgId: string) => void;
  onSelectPrompt: (promptText: string) => void;
  onActionClick: (action: ImActionOption) => void;
  onQuoteMessage?: (msg: ImMessage) => void;
  onOpenContactInfo: () => void;
  onClose: () => void;
  onBack?: () => void;
}

export const ImChatWindow: React.FC<ImChatWindowProps> = ({
  contact,
  messages,
  isTyping,
  isMuted,
  isPinned,
  onToggleMute,
  onTogglePin,
  onClearHistory,
  onDeleteMessage,
  onSelectPrompt,
  onActionClick,
  onQuoteMessage,
  onOpenContactInfo,
  onClose,
  onBack
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Auto scroll to bottom on new messages or typing
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-slate-950 min-w-0">
      {/* Top Header */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between bg-white/90 dark:bg-slate-950/90 backdrop-blur-sm z-10">
        <div className="flex items-center space-x-2.5 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="sm:hidden p-1.5 -ml-1 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="返回会话列表"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="relative cursor-pointer flex-shrink-0" onClick={onOpenContactInfo}>
            <img
              src={contact.avatar}
              alt={contact.name}
              className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-xs"
              referrerPolicy="no-referrer"
              onError={e => {
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name)}&background=6366f1&color=fff&size=128`;
              }}
            />
            {contact.type === 'bot' && (
              <span className="absolute -bottom-1 -right-1 p-0.5 bg-indigo-600 text-white rounded-md shadow-xs">
                <Sparkles className="w-2.5 h-2.5" />
              </span>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                {contact.name}
              </h4>
              {contact.type === 'bot' ? (
                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-medium rounded-full flex items-center space-x-1">
                  <span>智能助理</span>
                </span>
              ) : contact.type === 'group' ? (
                <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 font-medium rounded-full">
                  全员群组
                </span>
              ) : (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                  <span>在线</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {contact.department ? `${contact.department} · ` : ''}{contact.roleTitle}
            </p>
          </div>
        </div>

        {/* Header Action Tools */}
        <div className="flex items-center space-x-1">
          <button
            onClick={onTogglePin}
            className={`p-1.5 rounded-lg transition-colors ${
              isPinned
                ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={isPinned ? '取消置顶会话' : '置顶会话'}
          >
            <Pin className={`w-4 h-4 ${isPinned ? 'fill-amber-500 rotate-45' : ''}`} />
          </button>

          <button
            onClick={onToggleMute}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title={isMuted ? '开启提示音' : '静音提示音'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onClearHistory}
            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
            title="清空当前会话记录"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            onClick={onOpenContactInfo}
            className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors"
            title="查看名片与能力"
          >
            <Info className="w-4 h-4" />
          </button>

          {/* Close button on mobile */}
          <button
            onClick={onClose}
            className="sm:hidden p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
            title="关闭窗口"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Suggested Bot Prompt Pill Bar (if Bot and prompts exist) */}
      {contact.suggestedPrompts && contact.suggestedPrompts.length > 0 && (
        <div className="px-4 py-2 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center space-x-1.5 overflow-x-auto custom-scrollbar flex-shrink-0">
          <span className="text-[11px] text-slate-400 flex items-center space-x-1 flex-shrink-0">
            <Sparkles className="w-3 h-3 text-indigo-500" />
            <span>推荐指令:</span>
          </span>
          {contact.suggestedPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => onSelectPrompt(prompt)}
              className="text-[11px] px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-slate-700 rounded-full transition-all whitespace-nowrap shadow-2xs"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Message Timeline */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 p-4 overflow-y-auto space-y-4 custom-scrollbar bg-slate-50/40 dark:bg-slate-950/40"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6">
            <img
              src={contact.avatar}
              alt={contact.name}
              className="w-14 h-14 rounded-2xl object-cover mb-3 shadow-md border-2 border-white dark:border-slate-800"
              referrerPolicy="no-referrer"
              onError={e => {
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name)}&background=6366f1&color=fff&size=128`;
              }}
            />
            <h5 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
              与 {contact.name} 开始沟通
            </h5>
            <p className="text-xs text-slate-400 max-w-xs mb-4">
              {contact.bio || '发送消息开始即时对话，支持常用短语、代码片段与交互指令。'}
            </p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.isSelf;

            return (
              <div
                key={msg.id}
                className={`flex items-start space-x-2.5 group ${
                  isMe ? 'flex-row-reverse space-x-reverse' : ''
                }`}
              >
                {/* Sender Avatar */}
                <img
                  src={msg.senderAvatar}
                  alt={msg.senderName}
                  className="w-8 h-8 rounded-xl object-cover flex-shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs mt-0.5"
                  referrerPolicy="no-referrer"
                  onError={e => {
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(msg.senderName)}&background=6366f1&color=fff&size=128`;
                  }}
                />

                {/* Message Content Container */}
                <div className={`max-w-[75%] sm:max-w-[70%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  {/* Sender Name & Timestamp */}
                  <div className="flex items-center space-x-1.5 mb-1 px-0.5">
                    <span className="text-[11px] font-medium text-slate-400">
                      {msg.senderName}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {msg.timestamp}
                    </span>
                  </div>

                  {/* Quoted Message (if any) */}
                  {msg.quoteMessage && (
                    <div className="mb-1 text-[11px] p-2 bg-slate-100/80 dark:bg-slate-800/80 border-l-2 border-indigo-500 rounded text-slate-600 dark:text-slate-300 flex items-center space-x-1 max-w-full">
                      <CornerDownRight className="w-3 h-3 text-indigo-500 flex-shrink-0" />
                      <span className="font-medium text-indigo-600 dark:text-indigo-400 flex-shrink-0">
                        {msg.quoteMessage.senderName}:
                      </span>
                      <span className="truncate">{msg.quoteMessage.content}</span>
                    </div>
                  )}

                  {/* Bubble */}
                  <div
                    className={`relative p-3 text-xs leading-relaxed rounded-2xl shadow-2xs break-words whitespace-pre-wrap transition-all ${
                      isMe
                        ? 'bg-indigo-600 text-white rounded-tr-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-800 rounded-tl-xs'
                    }`}
                  >
                    {/* Image Attachment (if any) */}
                    {msg.imageUrl && (
                      <div className="mb-2 rounded-lg overflow-hidden border border-slate-200/50">
                        <img
                          src={msg.imageUrl}
                          alt="附件图片"
                          className="max-h-48 rounded object-cover cursor-pointer hover:opacity-90 transition-opacity"
                        />
                      </div>
                    )}

                    {/* Main Content */}
                    <p>{msg.content}</p>

                    {/* Interactive Action Buttons (for Bot replies) */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap gap-1.5">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={idx}
                            onClick={() => onActionClick(act)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center space-x-1 transition-all ${
                              act.variant === 'primary'
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                                : act.variant === 'secondary'
                                ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                                : 'bg-transparent border border-indigo-500/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                            }`}
                          >
                            <span>{act.label}</span>
                            {act.action === 'navigate' ? (
                              <ArrowRight className="w-3 h-3 ml-0.5" />
                            ) : (
                              <Sparkles className="w-3 h-3 ml-0.5" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Hover Quick Action Buttons (Copy, Quote, Delete) */}
                  <div
                    className={`flex items-center space-x-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 ${
                      isMe ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <button
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="p-1 hover:text-indigo-600 dark:hover:text-indigo-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="复制内容"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>

                    {onQuoteMessage && (
                      <button
                        onClick={() => onQuoteMessage(msg)}
                        className="p-1 hover:text-indigo-600 dark:hover:text-indigo-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="引用回复"
                      >
                        <Reply className="w-3 h-3" />
                      </button>
                    )}

                    <button
                      onClick={() => onDeleteMessage(msg.id)}
                      className="p-1 hover:text-rose-600 dark:hover:text-rose-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="删除此消息"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Typing indicator bubble */}
        {isTyping && (
          <div className="flex items-start space-x-2.5">
            <img
              src={contact.avatar}
              alt={contact.name}
              className="w-8 h-8 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-2xs mt-0.5"
              referrerPolicy="no-referrer"
              onError={e => {
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name)}&background=6366f1&color=fff&size=128`;
              }}
            />
            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl rounded-tl-xs shadow-2xs flex items-center space-x-1.5 text-xs text-slate-400">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {contact.name} 正在输入
              </span>
              <span className="flex space-x-1 items-center">
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
