import React, { useState, useRef, useEffect } from 'react';
import { Send, Smile, Paperclip, Sparkles, X, Image as ImageIcon, CornerDownRight } from 'lucide-react';
import type { ImMessage, QuickReplyPreset } from './types';
import { QUICK_REPLY_PRESETS } from './mockData';

interface ImInputBarProps {
  onSendMessage: (content: string, options?: { type?: ImMessage['type']; imageUrl?: string; quoteMessage?: ImMessage['quoteMessage'] }) => void;
  quoteMessage: ImMessage | null;
  onClearQuote: () => void;
}

const COMMON_EMOJIS = [
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇',
  '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😋', '😛', '😜',
  '👍', '👎', '👏', '🙌', '🤝', '👊', '✌️', '👌', '🚀', '🔥',
  '🎉', '💡', '✨', '⚡', '🛡️', '📊', '📈', '💻', '☕', '❤️'
];

export const ImInputBar: React.FC<ImInputBarProps> = ({
  onSendMessage,
  quoteMessage,
  onClearQuote
}) => {
  const [text, setText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showQuickPresets, setShowQuickPresets] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const presetRef = useRef<HTMLDivElement>(null);

  // Close popups when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
      if (presetRef.current && !presetRef.current.contains(e.target as Node)) {
        setShowQuickPresets(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSend = () => {
    if (!text.trim()) return;

    onSendMessage(text, {
      type: 'text',
      quoteMessage: quoteMessage
        ? {
            id: quoteMessage.id,
            senderName: quoteMessage.senderName,
            content: quoteMessage.content.slice(0, 40)
          }
        : undefined
    });

    setText('');
    onClearQuote();
    setShowEmojiPicker(false);
    setShowQuickPresets(false);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleAddEmoji = (emoji: string) => {
    setText(prev => prev + emoji);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleSelectPreset = (preset: QuickReplyPreset) => {
    setText(preset.content);
    setShowQuickPresets(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleSendMockImage = () => {
    const sampleImages = [
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?auto=format&fit=crop&w=600&q=80'
    ];
    const randImg = sampleImages[Math.floor(Math.random() * sampleImages.length)];
    onSendMessage('分享了一张监控数据图表附件：', {
      type: 'image',
      imageUrl: randImg
    });
  };

  return (
    <div className="flex-shrink-0 p-3 border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-950 relative z-10">
      {/* Quoted Message preview banner */}
      {quoteMessage && (
        <div className="mb-2 p-2 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-lg flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 truncate">
            <CornerDownRight className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
            <span className="font-semibold text-indigo-600 dark:text-indigo-400 flex-shrink-0">
              回复 @{quoteMessage.senderName}:
            </span>
            <span className="text-slate-600 dark:text-slate-300 truncate">
              {quoteMessage.content}
            </span>
          </div>
          <button
            onClick={onClearQuote}
            className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-2 relative">
        <div className="flex items-center space-x-1">
          {/* Emoji Popover trigger */}
          <div className="relative" ref={emojiRef}>
            <button
              id="im-emoji-btn"
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`p-1.5 rounded-lg transition-colors ${
                showEmojiPicker
                  ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="表情符号"
            >
              <Smile className="w-4 h-4" />
            </button>

            {showEmojiPicker && (
              <div className="absolute bottom-full left-0 mb-2 p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 w-64">
                <div className="text-[11px] font-semibold text-slate-400 mb-2 px-1">
                  常用表情
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {COMMON_EMOJIS.map((emoji, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleAddEmoji(emoji)}
                      className="text-base p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Presets Popover */}
          <div className="relative" ref={presetRef}>
            <button
              id="im-quick-presets-btn"
              type="button"
              onClick={() => setShowQuickPresets(!showQuickPresets)}
              className={`px-2 py-1 text-xs rounded-lg flex items-center space-x-1 transition-colors ${
                showQuickPresets
                  ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="常用快捷短语与指令"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>快捷指令</span>
            </button>

            {showQuickPresets && (
              <div className="absolute bottom-full left-0 mb-2 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 w-72 max-h-64 overflow-y-auto custom-scrollbar">
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5 px-2">
                  快捷短语 & 指令库
                </div>
                <div className="space-y-1">
                  {QUICK_REPLY_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      onClick={() => handleSelectPreset(preset)}
                      className="w-full text-left p-2 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition-colors group"
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                          {preset.title}
                        </span>
                        <span className="text-[10px] px-1 py-0.2 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded">
                          {preset.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {preset.content}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Send Attachment / Image */}
          <button
            type="button"
            onClick={handleSendMockImage}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="发送报表/图片附件"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
        </div>

        <span className="text-[10px] text-slate-400 hidden sm:inline-block">
          Enter 发送，Shift+Enter 换行
        </span>
      </div>

      {/* Textarea Input and Send Action */}
      <div className="flex items-end space-x-2">
        <textarea
          ref={textareaRef}
          id="im-message-textarea"
          rows={2}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入消息，或向机器人下达运维与数据指令..."
          className="flex-1 p-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 placeholder-slate-400 resize-none max-h-28 custom-scrollbar"
        />

        <button
          id="im-send-message-btn"
          type="button"
          disabled={!text.trim()}
          onClick={handleSend}
          className={`p-2.5 rounded-xl flex items-center justify-center transition-all ${
            text.trim()
              ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
          }`}
          title="发送消息"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
