import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useImState } from './useImState';
import { ImFloatingButton } from './ImFloatingButton';
import { ImSessionList } from './ImSessionList';
import { ImChatWindow } from './ImChatWindow';
import { ImInputBar } from './ImInputBar';
import { ImContactInfoModal } from './ImContactInfoModal';
import type { ImActionOption, ImMessage } from './types';
import { useAuth } from '../../../context/AuthContext';

export interface ImChatWidgetProps {
  /**
   * Optional navigation callback for bot action cards to route to pages
   */
  onNavigate?: (path: string) => void;
  /**
   * Initial open state
   */
  defaultOpen?: boolean;
}

/**
 * 独立的右下角即时通讯与智能助手模块 (Instant Messaging & AI Bot Widget)
 *
 * 【模块特性】：
 * 1. 独立自包含：所有状态、音效、消息持久化与机器人逻辑均封装在当前目录下。
 * 2. 多角色支持：支持同事间实时沟通、全员频道、以及多类智能机器人（智能运维、BI分析、安全审计、向导）。
 * 3. 极简集成与移除：若某系统不需要即时通讯，仅需在 MainLayout 中删除 <ImChatWidget /> 引用并删除 im 文件夹即可。
 */
export const ImChatWidget: React.FC<ImChatWidgetProps> = ({
  onNavigate,
  defaultOpen = false
}) => {
  const { twoFactorEnabled } = useAuth();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showContactInfo, setShowContactInfo] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState<ImMessage | null>(null);
  const [showMobileChat, setShowMobileChat] = useState(false);

  // Close widget when Escape key is pressed
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const {
    contacts,
    filteredContacts,
    activeSessionId,
    setActiveSessionId,
    activeContact,
    activeMessages,
    sessions,
    pinnedSessionIds,
    togglePinSession,
    isTyping,
    sendMessage,
    clearSessionHistory,
    deleteMessage,
    isMuted,
    toggleMute,
    searchQuery,
    setSearchQuery,
    filterTab,
    setFilterTab,
    totalUnreadCount
  } = useImState();

  const visibleActiveMessages = React.useMemo(() => twoFactorEnabled
    ? activeMessages
    : activeMessages.map(message => ({
        ...message,
        actions: message.actions?.filter(action => action.action !== 'navigate' || action.payload !== '/security-2fa')
      })), [activeMessages, twoFactorEnabled]);

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    setShowMobileChat(true);
    setQuoteMessage(null);
  };

  const handleActionClick = (action: ImActionOption) => {
    if (action.action === 'navigate' && action.payload) {
      if (!twoFactorEnabled && action.payload === '/security-2fa') return;
      if (onNavigate) {
        onNavigate(action.payload);
      }
    } else if (action.action === 'prompt' && action.payload) {
      sendMessage(action.payload);
    }
  };

  const handleSelectPrompt = (promptText: string) => {
    sendMessage(promptText);
  };

  return (
    <>
      {/* 1. Bottom-Right Floating Trigger Bubble */}
      <ImFloatingButton
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
        unreadCount={totalUnreadCount}
      />

      {/* 2. Chat Popup Widget Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="im-chat-widget-window"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 30 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={`fixed z-50 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex transition-all duration-300 ${
              isMaximized
                ? 'bottom-4 right-4 sm:bottom-6 sm:right-6 w-[95vw] sm:w-[900px] h-[85vh] sm:h-[700px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-4rem)]'
                : 'bottom-20 right-4 sm:right-6 w-[95vw] sm:w-[780px] h-[580px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-7rem)]'
            }`}
          >
            {/* Widget Main Flex Layout */}
            <div className="flex-1 flex overflow-hidden relative min-h-0 h-full">
              {/* Left Contacts / Sessions Panel */}
              <div
                className={`h-full flex-shrink-0 min-h-0 ${
                  showMobileChat ? 'hidden sm:flex' : 'flex w-full sm:w-auto'
                }`}
              >
                <ImSessionList
                  contacts={contacts}
                  filteredContacts={filteredContacts}
                  sessions={sessions}
                  activeSessionId={activeSessionId}
                  onSelectSession={handleSelectSession}
                  filterTab={filterTab}
                  onFilterTabChange={setFilterTab}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  pinnedSessionIds={pinnedSessionIds}
                  onClose={() => setIsOpen(false)}
                  onMaximize={() => setIsMaximized(!isMaximized)}
                  isMaximized={isMaximized}
                />
              </div>

              {/* Right Conversation Window & Input Bar */}
              <div
                className={`flex-1 flex flex-col h-full min-h-0 min-w-0 overflow-hidden ${
                  !showMobileChat ? 'hidden sm:flex' : 'flex'
                }`}
              >
                {activeContact ? (
                  <>
                    <ImChatWindow
                      contact={activeContact}
                      messages={visibleActiveMessages}
                      isTyping={isTyping}
                      isMuted={isMuted}
                      isPinned={pinnedSessionIds.includes(activeContact.id)}
                      onToggleMute={toggleMute}
                      onTogglePin={() => togglePinSession(activeContact.id)}
                      onClearHistory={() => clearSessionHistory(activeContact.id)}
                      onDeleteMessage={msgId => deleteMessage(activeContact.id, msgId)}
                      onSelectPrompt={handleSelectPrompt}
                      onActionClick={handleActionClick}
                      onQuoteMessage={msg => setQuoteMessage(msg)}
                      onOpenContactInfo={() => setShowContactInfo(true)}
                      onClose={() => setIsOpen(false)}
                      onBack={() => setShowMobileChat(false)}
                    />

                    <ImInputBar
                      onSendMessage={sendMessage}
                      quoteMessage={quoteMessage}
                      onClearQuote={() => setQuoteMessage(null)}
                    />
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center p-6 text-center text-slate-400 text-xs">
                    请从左侧选择联系人或 AI 助理开启对话
                  </div>
                )}
              </div>

              {/* Contact Profile Modal Overlay */}
              {activeContact && (
                <ImContactInfoModal
                  contact={activeContact}
                  isOpen={showContactInfo}
                  onClose={() => setShowContactInfo(false)}
                  onSelectPrompt={handleSelectPrompt}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
