import React from 'react';
import { MessageSquareText, Bot, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ImFloatingButtonProps {
  isOpen: boolean;
  onToggle: () => void;
  unreadCount?: number;
}

export const ImFloatingButton: React.FC<ImFloatingButtonProps> = ({
  isOpen,
  onToggle,
  unreadCount = 0
}) => {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center">
      {/* Floating trigger button */}
      <motion.button
        id="im-floating-trigger-btn"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onToggle}
        className={`relative flex items-center justify-center p-3.5 rounded-2xl shadow-xl transition-all duration-300 ${
          isOpen
            ? 'bg-slate-800 dark:bg-slate-700 text-white shadow-slate-900/20'
            : 'bg-gradient-to-tr from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-600 text-white shadow-indigo-500/30'
        }`}
        title={isOpen ? '最小化即时通讯' : '打开即时通讯 & 智能助手'}
        aria-label="打开即时通讯"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close-icon"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <X className="w-6 h-6" />
            </motion.div>
          ) : (
            <motion.div
              key="open-icon"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative flex items-center justify-center"
            >
              <MessageSquareText className="w-6 h-6" />
              <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-400"></span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unread badge */}
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-1.5 -left-1.5 flex items-center justify-center px-1.5 py-0.5 min-w-[20px] h-5 text-[11px] font-bold text-white bg-rose-500 rounded-full border-2 border-white dark:border-slate-900 shadow-sm animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </motion.button>
    </div>
  );
};
