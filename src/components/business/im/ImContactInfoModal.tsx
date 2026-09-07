import React from 'react';
import { X, Bot, Shield, Mail, Phone, Building, Sparkles, CheckCircle2 } from 'lucide-react';
import type { ImContact } from './types';

interface ImContactInfoModalProps {
  contact: ImContact;
  isOpen: boolean;
  onClose: () => void;
  onSelectPrompt?: (prompt: string) => void;
}

export const ImContactInfoModal: React.FC<ImContactInfoModalProps> = ({
  contact,
  isOpen,
  onClose,
  onSelectPrompt
}) => {
  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 bg-black/40 backdrop-blur-xs z-40 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header Banner */}
        <div className="relative h-20 bg-gradient-to-r from-indigo-600 to-indigo-800 p-3 flex justify-end">
          <button
            onClick={onClose}
            className="p-1 rounded-full bg-black/20 text-white hover:bg-black/40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card Body */}
        <div className="px-5 pb-5 -mt-10">
          <div className="flex items-end justify-between mb-3">
            <img
              src={contact.avatar}
              alt={contact.name}
              className="w-16 h-16 rounded-2xl object-cover border-4 border-white dark:border-slate-900 shadow-md bg-white"
              referrerPolicy="no-referrer"
              onError={e => {
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name)}&background=6366f1&color=fff&size=128`;
              }}
            />
            {contact.type === 'bot' ? (
              <span className="px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold text-xs rounded-full flex items-center space-x-1">
                <Sparkles className="w-3 h-3" />
                <span>智能助理</span>
              </span>
            ) : (
              <span className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-semibold text-xs rounded-full flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>全天在线</span>
              </span>
            )}
          </div>

          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {contact.name}
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            {contact.department ? `${contact.department} · ` : ''}{contact.roleTitle}
          </p>

          <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60 mb-4 leading-relaxed">
            {contact.bio || '致力于企业内快速沟通协同与实时管理。'}
          </p>

          {/* If Bot: show capabilities / suggested prompts */}
          {contact.type === 'bot' && contact.suggestedPrompts && (
            <div className="space-y-2 mb-4">
              <div className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1">
                <Bot className="w-3.5 h-3.5 text-indigo-500" />
                <span>支持的智能交互指令</span>
              </div>
              <div className="space-y-1.5">
                {contact.suggestedPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      if (onSelectPrompt) onSelectPrompt(prompt);
                      onClose();
                    }}
                    className="w-full text-left p-2 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-xs text-indigo-700 dark:text-indigo-300 flex items-center justify-between transition-colors group"
                  >
                    <span>{prompt}</span>
                    <Sparkles className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
