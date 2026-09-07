export type ContactType = 'bot' | 'user' | 'group';

export type UserOnlineStatus = 'online' | 'busy' | 'away' | 'offline';

export interface ImContact {
  id: string;
  name: string;
  avatar: string;
  type: ContactType;
  roleTitle: string;
  department?: string;
  status: UserOnlineStatus;
  bio?: string;
  isBot?: boolean;
  botCategory?: 'devops' | 'analytics' | 'security' | 'guide';
  suggestedPrompts?: string[];
  systemPrompt?: string;
  unreadCount?: number;
}

export type MessageType = 'text' | 'image' | 'code' | 'action_card' | 'system';

export interface ImActionOption {
  label: string;
  action: string;
  payload?: string;
  variant?: 'primary' | 'secondary' | 'outline';
}

export interface ImMessage {
  id: string;
  sessionId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  isSelf: boolean;
  isBot?: boolean;
  type: MessageType;
  content: string;
  timestamp: string;
  imageUrl?: string;
  codeLanguage?: string;
  actions?: ImActionOption[];
  quoteMessage?: {
    id: string;
    senderName: string;
    content: string;
  };
  status?: 'sending' | 'sent' | 'failed';
}

export interface ImSession {
  id: string;
  contactId: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount: number;
  isPinned?: boolean;
  draft?: string;
}

export interface QuickReplyPreset {
  id: string;
  title: string;
  content: string;
  category: '常用语' | '运维指令' | '数据查询' | '系统设置';
}
