/**
 * 即时通讯与智能助手模块 (Instant Messaging & AI Bot Widget)
 *
 * 如需在其他项目中移除该模块：
 * 1. 在 MainLayout.tsx 中移除 <ImChatWidget /> 引用
 * 2. 删除整个 src/components/business/im 目录即可
 */

export { ImChatWidget } from './ImChatWidget';
export type { ImChatWidgetProps } from './ImChatWidget';
export type { ImContact, ImMessage, ImSession, ImActionOption, QuickReplyPreset } from './types';
