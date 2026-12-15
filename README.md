# SangAdmin - 现代化企业级中后台 UI 模板

基于 **React 19 + TypeScript + Vite 6 + Tailwind CSS v4** 的独立管理后台 UI 模板。项目提供完整的页面布局、组件和 Mock 交互，用于快速搭建或演示中后台界面。业务数据、安全能力和接口契约均为模板内容，使用者应按实际产品进行调整和后端集成。

---

## 🌟 核心特性概览

- **🛡️ 细粒度 RBAC 动态权限体系**：
  - 支持多角色分配与可视化权限矩阵勾选。
  - 视图级与按钮级权限守卫拦截（`useAuth` / `hasPermission` 动态钩子）。
- **🔑 2FA 双因子安全认证与凭据管理 (`/security-2fa`)**：
  - **Passkey 通行密钥**：真实 WebAuthn 注册、无密码登录、二次验证、重命名与删除，支持本机认证器和外部安全密钥。
  - **统一安全验证**：添加/删除 Passkey、停用 TOTP 和轮换恢复码均可使用任意已有第二因素，当前会话内固定有效 5 分钟。
  - **TOTP 与独立恢复码**：支持验证器绑定、登录二次验证和安全停用；10 组一次性恢复码独立管理，并提供密码加恢复码的应急修复流程。
  - **超级管理员代清**：用户管理支持使用管理员本人的有效第二因素清除普通用户凭据；超级管理员目标仅能通过服务器 AdminBootstrap 工具离线清除。
- **🚫 认证安全策略与 IP 封禁防护 (`/auth-security`)**：
  - 防暴力破解自动化拦截（支持失败尝试次数阈值、时间窗口与封禁时长自定义）。
  - 实时被禁 IP 黑名单管理（支持手动添加封禁、一键解除封禁与批量清空）。
- **🏢 组织机构树管理 (`/org`)**：
  - 保留原设计的页头指标、双栏目录树、展开/折叠与搜索、详情页签、负责人卡片、成员表和下级机构卡片；真实 API 接入不替换原有视觉方案。
  - 真实 API 提供授权范围内的组织树、成员计数、元数据、负责人和分页成员查询。
  - 类型来自可维护字典，不硬编码行业类型；支持新增、移动、启停和空节点删除，根机构不提供移动、停用和删除入口。
  - 入口由登录响应 `systemMode.organizationEnabled` 决定，不新增前端配置开关；无组织模式隐藏侧栏、快捷搜索和用户归属字段，直接打开组织路由也不会加载模块。
  - 模式随当前用户缓存并在退出时清除；操作入口按服务端批量返回的动作范围控制，服务端仍执行最终校验。仅 Mock 模式使用内存演示数据。
  - 用户列表和个人资料显示真实机构名称，不再填充演示部门与职位；创建用户选择有效机构，基本资料与个人资料不修改归属，调拨单独调用版本校验接口。
  - 机构内支持搜索候选后调入成员、从成员表设置负责人及单独变更负责人；表单沿用原有网格、自定义下拉框和深浅色弹窗样式，人员查询保留分页与范围限制。
  - 角色与用户直接权限提供独立的组织范围编辑器，支持本机构、本机构及下级、指定机构和全部机构；空集合不授予普通机构访问。授权维护入口要求对应动作覆盖全部机构。
  - 超级管理员只能归属根机构；界面不提供调往下级或向非根机构成员授予超级管理员角色的选项。机构停用导致会话失效时清理本地凭据并返回登录页。
- **📊 商业智能 BI 与大屏看板 (`/analytics`)**：
  - 内置 Recharts 驱动的多维转化漏斗图、增长趋势折线图、全国业务分布及数据导出。
- **⚡ 智能导航与交互体验**：
  - 全局快捷命令面板（`Cmd + K` 或 `Ctrl + K`），支持快速页面直达与全局搜索。
  - 侧边栏折叠浮层精准交互、面包屑多级联动、全站通知消息中心与操作审计日志。
- **🧩 丰富开箱即用业务模板**：
  - **分步表单 (`/step-form`)**：带预检与表单校验的沉浸式 Step Form。
  - **高级资源列表 (`/resource-list`)**：分类 Tabs、卡片/表格双重视图切换、多条件组合筛选。
  - **结果状态页 (`/result-status`)**：成功、失败、处理中及 403 权限受限优雅回退页。
- **🎨 现代优雅视觉与主题**：
  - 极致深色模式（Dark Mode）与高对比度浅色模式无缝平滑切换。

---

## 👤 Mock 演示账号

以下账号只存在于 `npm run dev` 启动的 Mock 模式。Mock 登录需要用户名和任意非空密码，登录页快捷按钮会自动填入演示凭据。

| 角色身份 | 用户名 | 演示邮箱 | 默认权限说明 |
| :--- | :--- | :--- | :--- |
| **超级管理员** | `admin` | `admin@sang.cool` | 拥有系统全量模块与最高管理权限 |
| **系统运维官** | `lin.yu` | `lin.yu@sang.cool` | 拥有系统运维、2FA安全、IP封禁与审计日志权限 |
| **数据分析师** | `chen.ming` | `chen.ming@sang.cool` | 拥有 BI 数据看板、资源分析与报表导出权限 |
| **运营编辑官** | `zhang.wei` | `zhang.wei@sang.cool` | 拥有用户查看、组织架构与内容资源编辑权限 |
| **访客体验账号** | `guest` | `guest@sang.cool` | 基础只读权限，演示 403 权限拦截与受限状态 |

---

## 📁 目录结构规范

```text
sang-admin/
├── public/                 # 静态资源文件
├── src/
│   ├── components/         # 业务与通用 UI 组件库
│   │   ├── business/       # 业务领域组件
│   │   │   ├── notifications/ # 消息通知中心组件
│   │   │   ├── resource-list/ # 资源列表组件
│   │   │   ├── result-status/ # 结果状态页组件
│   │   │   ├── security/      # 认证安全页面与 2FA 交互原型
│   │   │   └── step-form/     # 分步表单业务组件
│   │   ├── common/         # 通用基础组件 (CommandPalette, CustomSelect 等)
│   │   ├── layout/         # 页面框架组件 (Header, Sidebar, MainLayout 等)
│   │   └── index.ts        # 组件统一导出入口
│   │
│   ├── context/            # 全局 React Context 状态管理
│   │   ├── AuthContext.tsx       # 当前用户登录、认证与会话状态
│   │   ├── PermissionContext.tsx # RBAC 角色与用户权限状态
│   │   ├── ThemeContext.tsx      # 浅色 / 深色主题状态
│   │   ├── ModalContext.tsx      # 全局弹窗与通知 Toast
│   │   └── index.ts              # 状态上下文统一导出
│   │
│   ├── data/               # 模拟 Mock 数据与导航路由配置
│   │   ├── mockData.ts     # Mock 初始角色、权限列表、用户及组织树
│   │   └── navigation.ts   # 侧边栏菜单分组、路由与权限映射配置
│   │
│   ├── types/              # TypeScript 类型定义
│   │   └── index.ts        # 全局 User, Role, OrgNode, Permission 等接口
│   │
│   ├── utils/              # 通用工具函数库
│   │   └── index.ts        # 树节点递归、日期格式化、导出工具
│   │
│   ├── views/              # 页面级视图组件 (Pages)
│   │   ├── AccessDeniedView.tsx   # 403 权限受限回退视图
│   │   ├── AnalyticsView.tsx      # BI 数据分析看板
│   │   ├── AuditLogView.tsx       # 操作审计日志
│   │   ├── AuthSecurityView.tsx   # 认证防护与 IP 封禁管理
│   │   ├── DashboardView.tsx      # 工作台概览
│   │   ├── LoginPage.tsx          # 登录页与演示账号快速通道
│   │   ├── NotificationsView.tsx  # 消息通知中心
│   │   ├── OrgManagementView.tsx  # 组织机构树多层级管理
│   │   ├── PermissionMatrixView.tsx # 权限分配矩阵
│   │   ├── ProfileView.tsx        # 个人中心
│   │   ├── ResourceListView.tsx   # 高级资源列表
│   │   ├── ResultStatusView.tsx   # 结果状态展示页
│   │   ├── RoleManagementView.tsx # 角色管理
│   │   ├── StepFormView.tsx       # 分步表单业务视图
│   │   ├── SystemSettingsView.tsx # 核心系统策略与集群监控
│   │   ├── TwoFactorAuthView.tsx  # 2FA 双因子安全与凭据设置
│   │   ├── UserManagementView.tsx # 用户管理
│   │   └── index.ts               # 视图统一导出入口
│   │
│   ├── App.tsx             # 根入口与登录拦截分发
│   ├── main.tsx            # Vite 挂载入口
│   └── index.css           # Tailwind CSS 与全局样式
│
├── package.json            # 依赖包管理与构建脚本
├── tsconfig.json           # TypeScript 配置文件
└── vite.config.ts          # Vite 构建与服务配置
```

---

## 🛠️ 快速开始

### 1. 安装依赖

```bash
npm install
# 或使用 pnpm / bun
pnpm install
```

### 2. 启动本地开发服务

```bash
npm run dev
```

两种模式均使用 `http://localhost:5173`，端口被占用时启动失败。`start` 模式不会提供 Mock 回退，接口行为由接入的后端负责。

### 3. 独立关闭 2FA 前端功能

在 `.env` 或运行环境中设置 `VITE_ENABLE_TWO_FACTOR=false`，即可隐藏 Passkey、TOTP、恢复码和应急恢复的登录、侧栏、个人中心及快捷命令入口。默认值为 `true`。
该配置独立于后端 `SystemPolicy:TwoFactorEnabled`，允许两个模板分别使用；一起部署时应按需要同时调整。后端登录响应中的 `data.twoFactor` 提供启用状态和数量摘要。

### 4. 构建生产包与类型检查

```bash
# 类型检查
npm run lint

# 构建生产产物
npm run build
```

打包产物将输出至 `dist/` 目录。

---

## 🔐 核心模块二次开发指南

### 1. 新增一个菜单页面

1. 在 `src/views/` 目录下新建视图文件，例如 `src/views/SupplierView.tsx`。
2. 在 `src/views/index.ts` 中导出新视图。
3. 在 `src/data/navigation.ts` 的 `NAV_ITEMS` 数组中添加对应的菜单项配置：

```typescript
{
  id: 'supplier',
  title: '供应商管理',
  icon: 'Truck', // 对应 Lucide 图标名称
  path: '/supplier',
  permission: 'supplier.view' // 必须与后端 Resource 声明一致
}
```

4. 在 `src/components/layout/MainLayout.tsx` 的 `renderActiveView` 逻辑中加入路径分支：

```tsx
case '/supplier':
  return <SupplierView onNavigate={handleNavigate} />;
```

### 2. RBAC 按钮级权限校验

在任意组件中导入 `useAuth` 钩子即可进行动态权限校验：

```tsx
import { useAuth } from '../context/AuthContext';

export const MyComponent = () => {
  const { hasPermission } = useAuth();

  return (
    <div>
      {hasPermission('users.create') && (
        <button className="px-4 py-2 bg-indigo-600 text-white rounded-xl">
          新增用户
        </button>
      )}
    </div>
  );
};
```

---

## 🎨 编写与样式规范

1. **原子化 CSS**：遵循 Tailwind CSS 工具类规范，不额外引入外部 CSS 文件。
2. **暗色模式兼容**：所有 Background 与 Text 颜色均配置 `dark:` 响应前缀（例如：`bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100`）。
3. **图标统一**：全部使用 `lucide-react` 图标库，确保全站风格高度一致。