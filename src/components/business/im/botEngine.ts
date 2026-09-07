import type { ImActionOption, ImContact } from './types';

export interface BotResponseResult {
  content: string;
  type?: 'text' | 'action_card' | 'code';
  actions?: ImActionOption[];
  codeLanguage?: string;
}

export function generateBotReply(
  contact: ImContact,
  userMessage: string,
  currentUserName: string
): BotResponseResult {
  const query = userMessage.trim().toLowerCase();

  // 1. SangOps Bot (智能运维总管)
  if (contact.botCategory === 'devops' || contact.id === 'bot-ops') {
    if (query.includes('状态') || query.includes('健康') || query.includes('服务器') || query.includes('负载') || query.includes('cpu')) {
      return {
        content: `【Sang 容器集群健康报告】\n🟢 全局服务状态：正常在线 (99.98% 可用率)\n⚡ CPU平均使用率：28.4%\n💾 内存占用：4.2 GB / 16 GB (26%)\n🛡️ 当前封禁可疑IP：4 个 (均已加入防御防火墙)\n🔗 数据库连接池：18 / 100 活跃`,
        actions: [
          { label: '查看安全防火墙', action: 'navigate', payload: '/auth-security', variant: 'primary' },
          { label: '查看系统审计日志', action: 'navigate', payload: '/audit', variant: 'outline' },
        ]
      };
    }

    if (query.includes('ip') || query.includes('封禁') || query.includes('攻击') || query.includes('安全')) {
      return {
        content: `⚠️ 安全中心检测到近 1 小时内有来自异常网段的 12 次高频扫描尝试，已自动触发 WAF 规则封锁。建议前往「安全与 IP 防护」页面核验封禁名单或配置白名单。`,
        actions: [
          { label: '前往安全防护配置', action: 'navigate', payload: '/auth-security', variant: 'primary' },
          { label: '查看审计追踪', action: 'navigate', payload: '/audit', variant: 'outline' }
        ]
      };
    }

    if (query.includes('备份') || query.includes('重启') || query.includes('发布') || query.includes('部署')) {
      return {
        content: `📦 最近一次自动化全量快照备份已于今天 04:00 归档至冷存储桶（耗时 1分12秒）。\n生产集群当前运行版本：v3.5.0-Release。系统各节点工作状态良好。`,
        actions: [
          { label: '查看系统参数设置', action: 'navigate', payload: '/settings', variant: 'primary' }
        ]
      };
    }

    return {
      content: `您好 ${currentUserName}！我是【Sang 智能运维助手】。\n我可以为您实时查询集群运行负载、诊断网络与IP封禁状态、或快速定位审计记录。您可以输入相关指令或点击下方快捷功能：`,
      actions: [
        { label: '📊 检查集群负载状态', action: 'prompt', payload: '帮我查询系统运行状态与服务器负载', variant: 'primary' },
        { label: '🛡️ 检查异常IP拦截', action: 'prompt', payload: '查询当前IP封禁与防护策略', variant: 'outline' },
        { label: '📋 查看审计日志', action: 'navigate', payload: '/audit', variant: 'secondary' }
      ]
    };
  }

  // 2. DataBot (智能 BI 数据分析助手)
  if (contact.botCategory === 'analytics' || contact.id === 'bot-data') {
    if (query.includes('营收') || query.includes('销售') || query.includes('收入') || query.includes('趋势') || query.includes('指标')) {
      return {
        content: `📈【7月商业智能运营指标速报】\n• 本月累计流水：¥1,085,000 (+18.4% 环比增长)\n• 独立访客(UV)：18,400 人次\n• 综合转化率：5.0% (已超过基准目标 4.2%)\n• 华东大区以 ¥320,000 业绩稳居第一。`,
        actions: [
          { label: '进入数据分析大屏', action: 'navigate', payload: '/analytics', variant: 'primary' },
          { label: '进入首页数据看板', action: 'navigate', payload: '/dashboard', variant: 'outline' }
        ]
      };
    }

    if (query.includes('大区') || query.includes('分布') || query.includes('用户') || query.includes('设备')) {
      return {
        content: `🗺️【区域与设备分布洞察】\n- 华东区域用户占比最高 (38.5%)，其次为华南 (27.2%)\n- 客户端终端以桌面 Chrome 为主 (58%)，移动端 Safari 增长迅猛 (24%)\n详细多维度热力分布已同步至数据大屏。`,
        actions: [
          { label: '查看详细分布图表', action: 'navigate', payload: '/analytics', variant: 'primary' }
        ]
      };
    }

    return {
      content: `您好 ${currentUserName}，我是【BI 数据分析助手】。\n我可以为您汇总多维度营收、流量转化漏斗、区域排名与设备画像。请告诉我您想了解的维度：`,
      actions: [
        { label: '💰 查看月度营收趋势', action: 'prompt', payload: '查询最新营收与转化率指标', variant: 'primary' },
        { label: '🗺️ 查看区域与设备分析', action: 'prompt', payload: '分析区域用户分布和设备终端', variant: 'outline' },
        { label: '📊 直达数据大屏', action: 'navigate', payload: '/analytics', variant: 'secondary' }
      ]
    };
  }

  // 3. SecBot (安全与合规审计助手)
  if (contact.botCategory === 'security' || contact.id === 'bot-sec') {
    if (query.includes('2fa') || query.includes('双因子') || query.includes('验证码') || query.includes('密钥')) {
      return {
        content: `🔐 2FA (两步验证) 为高安全等级账号提供 TOTP 动态口令保护。管理员可在「安全设置」中为敏感角色强制启用，并支持一键重置紧急备用码。`,
        actions: [
          { label: '配置 2FA 双因子认证', action: 'navigate', payload: '/security-2fa', variant: 'primary' },
          { label: '查看身份防护策略', action: 'navigate', payload: '/auth-security', variant: 'outline' }
        ]
      };
    }

    if (query.includes('审计') || query.includes('日志') || query.includes('追踪') || query.includes('痕迹')) {
      return {
        content: `📝 系统全站操作日志均由后台审计微服务严格记录，包含操作人 IP、时间戳、受影响目标及操作类型。支持按日期、危险等级与关键字深度检索。`,
        actions: [
          { label: '查看全部审计日志', action: 'navigate', payload: '/audit', variant: 'primary' }
        ]
      };
    }

    return {
      content: `您好 ${currentUserName}，我是【安全与合规机器人】。\n致力于保障后台数据资产安全、合规审查与账号身份鉴权防护。`,
      actions: [
        { label: '🔐 2FA 双因子认证管理', action: 'navigate', payload: '/security-2fa', variant: 'primary' },
        { label: '🛡️ IP 拦截与防护策略', action: 'navigate', payload: '/auth-security', variant: 'outline' },
        { label: '📋 查看最新审计痕迹', action: 'navigate', payload: '/audit', variant: 'secondary' }
      ]
    };
  }

  // 4. GuideBot (系统新手与流程助手)
  if (contact.botCategory === 'guide' || contact.id === 'bot-guide') {
    if (query.includes('用户') || query.includes('创建') || query.includes('添加')) {
      return {
        content: `👥 创建新用户步骤：\n1. 点击左侧菜单「用户管理」\n2. 点击右上角「新建用户」按钮\n3. 填写姓名、邮箱、部门并分配对应角色权限\n4. 提交后系统将生成默认安全凭据。`,
        actions: [
          { label: '前往用户管理页面', action: 'navigate', payload: '/users', variant: 'primary' }
        ]
      };
    }

    if (query.includes('角色') || query.includes('权限') || query.includes('矩阵')) {
      return {
        content: `🔑 权限管理核心说明：\n- 本系统基于标准 RBAC (Role-Based Access Control) 模型\n- 超级管理员拥有全站最高权限\n- 您可以在「权限矩阵」中精细化勾选各个模块的读取/编辑/删除节点。`,
        actions: [
          { label: '管理系统角色', action: 'navigate', payload: '/roles', variant: 'primary' },
          { label: '配置权限矩阵', action: 'navigate', payload: '/permissions', variant: 'outline' }
        ]
      };
    }

    if (query.includes('分步表单') || query.includes('流程') || query.includes('发布')) {
      return {
        content: `📑 复杂任务建议使用「分步表单」模块，支持基础信息、环境配置、风控审核与提交确认的全流程向导体验。`,
        actions: [
          { label: '体验分步表单向导', action: 'navigate', payload: '/step-form', variant: 'primary' }
        ]
      };
    }

    return {
      content: `您好 ${currentUserName}，我是【SangAdmin 快捷操作向导】！\n无论您想了解如何分配权限、添加组织架构、还是体验分步审批表单，随时可以向我提问：`,
      actions: [
        { label: '👥 如何新增系统用户？', action: 'prompt', payload: '如何创建新用户并分配角色？', variant: 'primary' },
        { label: '🔑 如何配置角色权限矩阵？', action: 'prompt', payload: '如何调整角色权限矩阵？', variant: 'outline' },
        { label: '🏢 查看组织架构树', action: 'navigate', payload: '/org', variant: 'secondary' }
      ]
    };
  }

  // 5. Default generic bot reply
  return {
    content: `收到您的消息：“${userMessage}”。\n系统助手正在持续处理中，如需快速跳转相关模块，可点击下方导航：`,
    actions: [
      { label: '进入控制台总览', action: 'navigate', payload: '/dashboard', variant: 'primary' },
      { label: '查看系统设置', action: 'navigate', payload: '/settings', variant: 'outline' }
    ]
  };
}

export function generateCoworkerReply(
  contact: ImContact,
  userMessage: string,
  currentUserName: string
): string {
  const replies = [
    `好的 ${currentUserName}，我已经收到了，稍后处理完手头的配置就跟进回复你！`,
    `收到！关于“${userMessage.slice(0, 15)}...”，我刚才在后台看了一下，相关的指标和配置已经同步更新了。`,
    `没问题！今天下午的研发技术同步会我们再对一下细节。`,
    `收到，我已经把这个工单同步到部门需求池了，晚点拉你一起核验。`,
    `明白！我这边已经记录下来了，稍等我测试一下就给你反馈。`
  ];
  return replies[Math.floor(Math.random() * replies.length)];
}
