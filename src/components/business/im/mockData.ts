import type { ImContact, ImMessage, QuickReplyPreset } from './types';

export const IM_BOT_CONTACTS: ImContact[] = [
  {
    id: 'bot-ops',
    name: 'Sang 智能运维总管',
    avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80',
    type: 'bot',
    roleTitle: 'DevOps & AIOps 机器人',
    department: '智能运维中台',
    status: 'online',
    isBot: true,
    botCategory: 'devops',
    bio: '7×24小时自动化监控生产集群容器、负载状态与可疑 IP 拦截拦截策略。',
    suggestedPrompts: [
      '帮我查询系统运行状态与服务器负载',
      '查询当前IP封禁与防护策略',
      '最近一次数据备份是什么时候？'
    ]
  },
  {
    id: 'bot-data',
    name: 'BI 商业智能分析助手',
    avatar: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=200&q=80',
    type: 'bot',
    roleTitle: 'Data Intelligence Bot',
    department: '商业智能与大数据部',
    status: 'online',
    isBot: true,
    botCategory: 'analytics',
    bio: '实时掌握全站营收大盘、转化漏斗、区域排名与设备画像。',
    suggestedPrompts: [
      '查询最新营收与转化率指标',
      '分析区域用户分布和设备终端',
      '导出今日数据分析概览'
    ]
  },
  {
    id: 'bot-sec',
    name: '安全与合规审计助手',
    avatar: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=200&q=80',
    type: 'bot',
    roleTitle: 'Security & Audit Bot',
    department: '风控合规部',
    status: 'online',
    isBot: true,
    botCategory: 'security',
    bio: '负责全站 2FA 双因子安全验证审计、高危操作追溯及 IP 黑白名单。',
    suggestedPrompts: [
      '如何配置 2FA 双因子认证？',
      '查看最近的高危审计记录',
      '如何申请提升账户安全等级？'
    ]
  },
  {
    id: 'bot-guide',
    name: '系统新手与流程向导',
    avatar: 'https://images.unsplash.com/photo-1535378917042-10a22c95931a?auto=format&fit=crop&w=200&q=80',
    type: 'bot',
    roleTitle: 'System Guide Assistant',
    department: '总经办 / 运营支持',
    status: 'online',
    isBot: true,
    botCategory: 'guide',
    bio: '提供新员工入职系统指引、RBAC 权限分配向导与分步表单审批流程教学。',
    suggestedPrompts: [
      '如何创建新用户并分配角色？',
      '如何调整角色权限矩阵？',
      '体验企业分步审批表单向导'
    ]
  }
];

export const IM_GROUP_CONTACTS: ImContact[] = [
  {
    id: 'group-all',
    name: 'Sang 科技全员交流群',
    avatar: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=200&q=80',
    type: 'group',
    roleTitle: '企业公共频道 (118人)',
    department: '全员频道',
    status: 'online',
    bio: 'Sang 科技集团全员即时协同频道，发布系统公告、技术探讨与跨部门协作。'
  }
];

export const QUICK_REPLY_PRESETS: QuickReplyPreset[] = [
  {
    id: 'qp-1',
    category: '常用语',
    title: '收到请稍等',
    content: '好的，我已经收到您的需求，正在核验相关信息，请稍候！'
  },
  {
    id: 'qp-2',
    category: '常用语',
    title: '已处理完成',
    content: '该事项已处理完毕并同步发布至系统，请您核对确认。'
  },
  {
    id: 'qp-3',
    category: '运维指令',
    title: '检查服务器负载',
    content: '帮我查询系统运行状态与服务器负载'
  },
  {
    id: 'qp-4',
    category: '运维指令',
    title: '查看IP防护',
    content: '查询当前IP封禁与防护策略'
  },
  {
    id: 'qp-5',
    category: '数据查询',
    title: '本月营收速报',
    content: '查询最新营收与转化率指标'
  },
  {
    id: 'qp-6',
    category: '数据查询',
    title: '区域与终端分布',
    content: '分析区域用户分布和设备终端'
  },
  {
    id: 'qp-7',
    category: '系统设置',
    title: '新建用户向导',
    content: '如何创建新用户并分配角色？'
  },
  {
    id: 'qp-8',
    category: '系统设置',
    title: '配置双因子2FA',
    content: '如何配置 2FA 双因子认证？'
  }
];

export const INITIAL_STARTER_MESSAGES: Record<string, ImMessage[]> = {
  'bot-ops': [
    {
      id: 'msg-ops-1',
      sessionId: 'bot-ops',
      senderId: 'bot-ops',
      senderName: 'Sang 智能运维总管',
      senderAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80',
      isSelf: false,
      isBot: true,
      type: 'text',
      content: '👋 您好！我是 Sang 智能运维总管。集群各节点当前运行平稳，您可以随时向我询问服务器健康状态、异常IP防护情况或备份进度。',
      timestamp: '今天 09:00',
      actions: [
        { label: '📊 检查集群负载状态', action: 'prompt', payload: '帮我查询系统运行状态与服务器负载', variant: 'primary' },
        { label: '🛡️ 检查异常IP拦截', action: 'prompt', payload: '查询当前IP封禁与防护策略', variant: 'outline' }
      ]
    }
  ],
  'bot-data': [
    {
      id: 'msg-data-1',
      sessionId: 'bot-data',
      senderId: 'bot-data',
      senderName: 'BI 商业智能分析助手',
      senderAvatar: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=200&q=80',
      isSelf: false,
      isBot: true,
      type: 'text',
      content: '📈 您好！我是您的 BI 数据分析助手。本月核心营收数据与转化率漏斗已完成聚合，需要为您呈现速报吗？',
      timestamp: '今天 09:15',
      actions: [
        { label: '💰 查看月度营收趋势', action: 'prompt', payload: '查询最新营收与转化率指标', variant: 'primary' },
        { label: '🗺️ 查看区域与设备分析', action: 'prompt', payload: '分析区域用户分布和设备终端', variant: 'outline' }
      ]
    }
  ],
  'bot-sec': [
    {
      id: 'msg-sec-1',
      sessionId: 'bot-sec',
      senderId: 'bot-sec',
      senderName: '安全与合规审计助手',
      senderAvatar: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=200&q=80',
      isSelf: false,
      isBot: true,
      type: 'text',
      content: '🛡️ 早上好！安全合规中心为您值守。当前全站 2FA 双因子防护覆盖率达标，最近未发现未授权越权访问。',
      timestamp: '今天 09:30',
      actions: [
        { label: '🔐 2FA 双因子认证管理', action: 'navigate', payload: '/security-2fa', variant: 'primary' },
        { label: '📋 查看最新审计痕迹', action: 'navigate', payload: '/audit', variant: 'outline' }
      ]
    }
  ],
  'bot-guide': [
    {
      id: 'msg-guide-1',
      sessionId: 'bot-guide',
      senderId: 'bot-guide',
      senderName: '系统新手与流程向导',
      senderAvatar: 'https://images.unsplash.com/photo-1535378917042-10a22c95931a?auto=format&fit=crop&w=200&q=80',
      isSelf: false,
      isBot: true,
      type: 'text',
      content: '✨ 欢迎使用 SangAdmin 现代化企业管理后台！如果您在配置权限、管理用户或提交表单中有任何疑问，随时可以提问。',
      timestamp: '今天 09:45',
      actions: [
        { label: '👥 如何新增系统用户？', action: 'prompt', payload: '如何创建新用户并分配角色？', variant: 'primary' },
        { label: '🔑 如何配置角色权限矩阵？', action: 'prompt', payload: '如何调整角色权限矩阵？', variant: 'outline' }
      ]
    }
  ],
  'group-all': [
    {
      id: 'msg-grp-1',
      sessionId: 'group-all',
      senderId: 'usr-2',
      senderName: '林雨晴',
      senderAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      isSelf: false,
      type: 'text',
      content: '大家好，今天下午 16:00 将进行 v3.5.0 灰度发布验证，请各业务模块负责人关注监控看板指标。',
      timestamp: '今天 10:10'
    },
    {
      id: 'msg-grp-2',
      sessionId: 'group-all',
      senderId: 'usr-3',
      senderName: '陈明哲',
      senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      isSelf: false,
      type: 'text',
      content: '商业智能分析大屏与多维图表模块已完成压测，数据链路运转顺畅！🚀',
      timestamp: '今天 10:14'
    }
  ]
};
