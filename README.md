# SangAdmin

基于 **React 19 + TypeScript + Vite 6 + Tailwind CSS v4** 的现代化企业级中后台 UI 模板。

本项目是一个可独立运行、独立构建和独立发布的前端仓库，提供完整的页面布局、通用组件和交互原型。业务数据默认通过本地 Mock 内容展示，接入实际业务时可按项目需求替换数据源与权限实现。

---

## 核心特性

- 企业级后台布局与响应式界面
- 基于角色的页面、菜单和按钮权限交互
- 用户、角色、组织机构和权限矩阵管理界面
- 登录、个人资料、通知中心和操作审计页面
- TOTP、Passkey、恢复码等安全交互界面
- IP 防护策略、登录策略和系统策略展示界面
- BI 看板、趋势图、漏斗图与数据导出交互
- 分步表单、资源列表、结果状态和 403 权限页面
- 全局快捷命令面板、面包屑、主题切换与侧边栏折叠
- 完整浅色、深色主题和现代化视觉组件

---

## 技术栈

- React 19
- TypeScript
- Vite 6
- Tailwind CSS v4
- Recharts
- Lucide React
- SimpleWebAuthn 浏览器组件

---

## 快速开始

### 安装依赖

```bash
npm install
```

也可以使用 pnpm 或 bun。

### 启动开发服务

```bash
npm run dev
```

开发模式使用本地 Mock 数据，默认地址为 `http://localhost:5173`。端口被占用时会因配置的严格端口策略启动失败。

### 构建生产包

```bash
npm run lint
npm run build
```

打包产物默认输出到 `dist/` 目录。

### 本地预览

```bash
npm run preview
```

---

## Mock 演示账号

Mock 登录只需要用户名和任意非空密码。登录页也提供演示账号快捷填充。

| 角色身份 | 用户名 |
| :--- | :--- |
| 超级管理员 | `admin` |
| 系统运维官 | `lin.yu` |
| 数据分析师 | `chen.ming` |
| 运营编辑官 | `zhang.wei` |
| 访客体验账号 | `guest` |

演示账号仅用于本地 Mock 展示，不代表生产环境中的真实用户。

---

## 功能配置

可通过项目根目录的 `.env` 或运行环境配置前端功能：

```dotenv
# 是否启用多角色分配界面
VITE_ENABLE_MULTI_ROLE=true

# 是否启用用户直接权限设置界面
VITE_ENABLE_USER_DIRECT_PERMISSIONS=true

# 是否显示 TOTP、Passkey、恢复码等安全功能入口
VITE_ENABLE_TWO_FACTOR=true
```

完整示例请参考 `.env.example`。

---

## 目录结构

```text
sang-admin/
├── public/                 # 静态资源
├── src/
│   ├── components/         # 通用组件与业务组件
│   ├── context/            # 主题、认证与权限状态
│   ├── data/               # Mock 数据和导航配置
│   ├── types/              # 类型定义
│   ├── utils/              # 通用工具
│   ├── views/              # 页面级视图
│   ├── App.tsx             # 应用入口
│   ├── main.tsx            # Vite 挂载入口
│   └── index.css           # 全局样式
├── tests/                  # 测试
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 二次开发

### 新增页面

1. 在 `src/views/` 下创建页面组件并在 `src/views/index.ts` 中导出。
2. 在 `src/data/navigation.ts` 的 `NAV_ITEMS` 中添加菜单和路由配置。
3. 在应用布局中注册页面对应的视图渲染。

示例：

```typescript
{
  id: 'supplier',
  title: '供应商管理',
  icon: 'Truck',
  path: '/supplier',
  permission: 'supplier.view'
}
```

### 使用权限状态

```tsx
import { useAuth } from '../context/AuthContext';

export const MyComponent = () => {
  const { hasPermission } = useAuth();

  return hasPermission('users.create')
    ? <button>新增用户</button>
    : null;
};
```

`useAuth` 可用于控制菜单、页面操作和按钮的显示与交互；具体权限来源可按项目需求自定义。

---

## 样式规范

- 优先使用 Tailwind CSS 工具类
- 深色模式使用 `dark:` 前缀
- 图标统一使用 `lucide-react`
- 通用组件放置在 `src/components/common/`
- 业务组件放置在 `src/components/business/`
- 页面级组件放置在 `src/views/`
