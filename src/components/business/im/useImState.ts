import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { DEFAULT_USERS } from '../../../data/mockData';
import type { ImContact, ImMessage, ImSession } from './types';
import { IM_BOT_CONTACTS, IM_GROUP_CONTACTS, INITIAL_STARTER_MESSAGES } from './mockData';
import { generateBotReply, generateCoworkerReply } from './botEngine';
import { imSound } from './sound';

const STORAGE_MESSAGES_KEY = 'sang_im_messages_v2';
const STORAGE_SESSIONS_KEY = 'sang_im_sessions_v2';

export function useImState() {
  const { currentUser } = useAuth();

  // Combine contacts (Bots + Groups + Colleagues excluding self)
  const contacts = useMemo<ImContact[]>(() => {
    const colleagueContacts: ImContact[] = DEFAULT_USERS
      .filter(u => !currentUser || u.id !== currentUser.id)
      .map(u => ({
        id: u.id,
        name: u.name,
        avatar: u.avatar,
        type: 'user',
        roleTitle: u.roleName || u.position,
        department: u.department,
        status: u.status === 'active' ? 'online' : 'away',
        bio: u.bio || `${u.department} - ${u.position}`
      }));

    return [...IM_BOT_CONTACTS, ...IM_GROUP_CONTACTS, ...colleagueContacts];
  }, [currentUser]);

  // Messages map: Record<sessionId, ImMessage[]>
  const [messagesMap, setMessagesMap] = useState<Record<string, ImMessage[]>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MESSAGES_KEY) || localStorage.getItem('sang_im_messages_v1');
      if (saved) {
        const parsed: Record<string, ImMessage[]> = JSON.parse(saved);
        // Sanitize any broken legacy avatars
        Object.keys(parsed).forEach(k => {
          parsed[k] = parsed[k].map(m => {
            if (m.senderId === 'bot-data' || m.senderAvatar?.includes('photo-1614680376593')) {
              return { ...m, senderAvatar: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=200&q=80' };
            }
            return m;
          });
        });
        return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_STARTER_MESSAGES;
  });

  // Active selected contact / session ID
  const [activeSessionId, setActiveSessionId] = useState<string>('bot-ops');

  // Typing indicators: Record<sessionId, boolean>
  const [typingMap, setTypingMap] = useState<Record<string, boolean>>({});

  // Pinned session IDs
  const [pinnedSessionIds, setPinnedSessionIds] = useState<string[]>(['bot-ops']);

  // Sound mute state
  const [isMuted, setIsMuted] = useState<boolean>(() => imSound.getMuted());

  // Search keyword
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Active filter tab: 'all' | 'bots' | 'users' | 'groups'
  const [filterTab, setFilterTab] = useState<'all' | 'bots' | 'users' | 'groups'>('all');

  // Save messages to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(messagesMap));
    } catch {
      // ignore
    }
  }, [messagesMap]);

  // Active contact details
  const activeContact = useMemo(() => {
    return contacts.find(c => c.id === activeSessionId) || contacts[0];
  }, [contacts, activeSessionId]);

  // Active messages
  const activeMessages = useMemo(() => {
    return messagesMap[activeSessionId] || [];
  }, [messagesMap, activeSessionId]);

  // Derived sessions list
  const sessions = useMemo<ImSession[]>(() => {
    return contacts.map(c => {
      const msgs = messagesMap[c.id] || [];
      const lastMsg = msgs[msgs.length - 1];
      const isPinned = pinnedSessionIds.includes(c.id);

      return {
        id: c.id,
        contactId: c.id,
        lastMessage: lastMsg ? (lastMsg.type === 'image' ? '[图片]' : lastMsg.content) : c.bio || '点击发起即时对话',
        lastMessageTime: lastMsg ? lastMsg.timestamp : '',
        unreadCount: 0, // calculated or tracked
        isPinned
      };
    });
  }, [contacts, messagesMap, pinnedSessionIds]);

  // Filtered contacts/sessions
  const filteredContacts = useMemo(() => {
    return contacts.filter(c => {
      // Tab filter
      if (filterTab === 'bots' && c.type !== 'bot') return false;
      if (filterTab === 'users' && c.type !== 'user') return false;
      if (filterTab === 'groups' && c.type !== 'group') return false;

      // Query filter
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.roleTitle.toLowerCase().includes(q) ||
        (c.department && c.department.toLowerCase().includes(q))
      );
    });
  }, [contacts, filterTab, searchQuery]);

  // Total unread count indicator (simulated 1-2 for initial badge)
  const totalUnreadCount = useMemo(() => {
    // Check if initial starter has messages
    return 1;
  }, []);

  const toggleMute = () => {
    const next = !isMuted;
    imSound.setMuted(next);
    setIsMuted(next);
  };

  const togglePinSession = (sessionId: string) => {
    setPinnedSessionIds(prev =>
      prev.includes(sessionId) ? prev.filter(id => id !== sessionId) : [...prev, sessionId]
    );
  };

  const clearSessionHistory = (sessionId: string) => {
    setMessagesMap(prev => ({
      ...prev,
      [sessionId]: []
    }));
  };

  const deleteMessage = (sessionId: string, messageId: string) => {
    setMessagesMap(prev => ({
      ...prev,
      [sessionId]: (prev[sessionId] || []).filter(m => m.id !== messageId)
    }));
  };

  // Send message
  const sendMessage = useCallback((
    content: string,
    options?: {
      type?: ImMessage['type'];
      imageUrl?: string;
      codeLanguage?: string;
      quoteMessage?: ImMessage['quoteMessage'];
    }
  ) => {
    if (!content.trim() && !options?.imageUrl) return;

    const senderName = currentUser?.name || '当前用户';
    const senderAvatar = currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';
    const senderId = currentUser?.id || 'usr-self';

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    const userMessage: ImMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      sessionId: activeSessionId,
      senderId,
      senderName,
      senderAvatar,
      isSelf: true,
      type: options?.type || 'text',
      content: content.trim(),
      imageUrl: options?.imageUrl,
      codeLanguage: options?.codeLanguage,
      quoteMessage: options?.quoteMessage,
      timestamp: timeStr,
      status: 'sent'
    };

    // Append message immediately
    setMessagesMap(prev => ({
      ...prev,
      [activeSessionId]: [...(prev[activeSessionId] || []), userMessage]
    }));

    imSound.playSendSound();

    const targetContact = contacts.find(c => c.id === activeSessionId);
    if (!targetContact) return;

    // Trigger typing state
    setTypingMap(prev => ({ ...prev, [activeSessionId]: true }));

    // Automated responses
    if (targetContact.type === 'bot') {
      const delay = 650 + Math.random() * 400;
      setTimeout(() => {
        const botReply = generateBotReply(targetContact, content, senderName);
        const replyTime = new Date();
        const replyTimeStr = `${replyTime.getHours().toString().padStart(2, '0')}:${replyTime.getMinutes().toString().padStart(2, '0')}`;

        const botMsg: ImMessage = {
          id: `bot-msg-${Date.now()}`,
          sessionId: activeSessionId,
          senderId: targetContact.id,
          senderName: targetContact.name,
          senderAvatar: targetContact.avatar,
          isSelf: false,
          isBot: true,
          type: botReply.type || 'text',
          content: botReply.content,
          actions: botReply.actions,
          codeLanguage: botReply.codeLanguage,
          timestamp: replyTimeStr,
          status: 'sent'
        };

        setMessagesMap(prev => ({
          ...prev,
          [activeSessionId]: [...(prev[activeSessionId] || []), botMsg]
        }));
        setTypingMap(prev => ({ ...prev, [activeSessionId]: false }));
        imSound.playReceiveSound();
      }, delay);
    } else if (targetContact.type === 'user') {
      const delay = 1000 + Math.random() * 600;
      setTimeout(() => {
        const replyText = generateCoworkerReply(targetContact, content, senderName);
        const replyTime = new Date();
        const replyTimeStr = `${replyTime.getHours().toString().padStart(2, '0')}:${replyTime.getMinutes().toString().padStart(2, '0')}`;

        const coworkerMsg: ImMessage = {
          id: `coworker-msg-${Date.now()}`,
          sessionId: activeSessionId,
          senderId: targetContact.id,
          senderName: targetContact.name,
          senderAvatar: targetContact.avatar,
          isSelf: false,
          isBot: false,
          type: 'text',
          content: replyText,
          timestamp: replyTimeStr,
          status: 'sent'
        };

        setMessagesMap(prev => ({
          ...prev,
          [activeSessionId]: [...(prev[activeSessionId] || []), coworkerMsg]
        }));
        setTypingMap(prev => ({ ...prev, [activeSessionId]: false }));
        imSound.playReceiveSound();
      }, delay);
    } else if (targetContact.type === 'group') {
      const delay = 800 + Math.random() * 500;
      setTimeout(() => {
        const randColleague = DEFAULT_USERS.find(u => !currentUser || u.id !== currentUser.id) || DEFAULT_USERS[1];
        const replyTime = new Date();
        const replyTimeStr = `${replyTime.getHours().toString().padStart(2, '0')}:${replyTime.getMinutes().toString().padStart(2, '0')}`;

        const groupMsg: ImMessage = {
          id: `group-msg-${Date.now()}`,
          sessionId: activeSessionId,
          senderId: randColleague.id,
          senderName: randColleague.name,
          senderAvatar: randColleague.avatar,
          isSelf: false,
          type: 'text',
          content: `收到！已在全员频道同步备忘。👍`,
          timestamp: replyTimeStr,
          status: 'sent'
        };

        setMessagesMap(prev => ({
          ...prev,
          [activeSessionId]: [...(prev[activeSessionId] || []), groupMsg]
        }));
        setTypingMap(prev => ({ ...prev, [activeSessionId]: false }));
        imSound.playReceiveSound();
      }, delay);
    }
  }, [activeSessionId, currentUser, contacts]);

  return {
    contacts,
    filteredContacts,
    activeSessionId,
    setActiveSessionId,
    activeContact,
    activeMessages,
    sessions,
    pinnedSessionIds,
    togglePinSession,
    isTyping: !!typingMap[activeSessionId],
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
  };
}
