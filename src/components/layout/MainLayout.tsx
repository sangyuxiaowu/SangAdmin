import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { CommandPalette } from '../common/CommandPalette';
import { ImChatWidget } from '../business/im';
import { useAuth } from '../../context/AuthContext';
import { MaintenanceNotice } from '../common/MaintenanceNotice';
import { isModulePathAvailable } from '../../data/navigation';

const DashboardView = lazy(() => import('../../views/DashboardView').then(({ DashboardView }) => ({ default: DashboardView })));
const AnalyticsView = lazy(() => import('../../views/AnalyticsView').then(({ AnalyticsView }) => ({ default: AnalyticsView })));
const UserManagementView = lazy(() => import('../../views/UserManagementView').then(({ UserManagementView }) => ({ default: UserManagementView })));
const OrgManagementView = lazy(() => import('../../views/OrgManagementView').then(({ OrgManagementView }) => ({ default: OrgManagementView })));
const RoleManagementView = lazy(() => import('../../views/RoleManagementView').then(({ RoleManagementView }) => ({ default: RoleManagementView })));
const PermissionMatrixView = lazy(() => import('../../views/PermissionMatrixView').then(({ PermissionMatrixView }) => ({ default: PermissionMatrixView })));
const ProfileView = lazy(() => import('../../views/ProfileView').then(({ ProfileView }) => ({ default: ProfileView })));
const TwoFactorAuthView = lazy(() => import('../../views/TwoFactorAuthView').then(({ TwoFactorAuthView }) => ({ default: TwoFactorAuthView })));
const AuthSecurityView = lazy(() => import('../../views/AuthSecurityView').then(({ AuthSecurityView }) => ({ default: AuthSecurityView })));
const SystemSettingsView = lazy(() => import('../../views/SystemSettingsView').then(({ SystemSettingsView }) => ({ default: SystemSettingsView })));
const AuditLogView = lazy(() => import('../../views/AuditLogView').then(({ AuditLogView }) => ({ default: AuditLogView })));
const StepFormView = lazy(() => import('../../views/StepFormView').then(({ StepFormView }) => ({ default: StepFormView })));
const ResourceListView = lazy(() => import('../../views/ResourceListView').then(({ ResourceListView }) => ({ default: ResourceListView })));
const NotificationsView = lazy(() => import('../../views/NotificationsView').then(({ NotificationsView }) => ({ default: NotificationsView })));
const ResultStatusView = lazy(() => import('../../views/ResultStatusView').then(({ ResultStatusView }) => ({ default: ResultStatusView })));

const DEFAULT_PATH = '/dashboard';

const getHashPath = () => window.location.hash.slice(1) || DEFAULT_PATH;

export const MainLayout: React.FC = () => {
  const { maintenanceMode, currentUser, twoFactorEnabled, systemMode } = useAuth();
  const [currentPath, setCurrentPath] = useState(getHashPath);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', `#${DEFAULT_PATH}`);
    }

    const handleHashChange = () => setCurrentPath(getHashPath());
    window.addEventListener('hashchange', handleHashChange);

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
    window.location.hash = path;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderActiveView = () => {
    switch (currentPath) {
      case '/dashboard':
        return <DashboardView onNavigate={handleNavigate} />;
      case '/analytics':
        return <AnalyticsView onNavigate={handleNavigate} />;
      case '/users':
        return <UserManagementView onNavigate={handleNavigate} />;
      case '/org':
        return isModulePathAvailable(currentPath, systemMode, twoFactorEnabled)
          ? <OrgManagementView onNavigate={handleNavigate} />
          : <div className="space-y-4 rounded-xl bg-white dark:bg-slate-900 p-6" role="status">
              <h1 className="text-xl font-semibold">本系统未启用组织管理</h1>
              <p className="text-sm text-slate-500">组织模式已在初始化时固定，不能通过页面入口切换。</p>
              <button className="text-indigo-600" onClick={() => handleNavigate(DEFAULT_PATH)}>返回工作台</button>
            </div>;
      case '/roles':
        return <RoleManagementView onNavigate={handleNavigate} />;
      case '/permissions':
        return <PermissionMatrixView onNavigate={handleNavigate} />;
      case '/profile':
        return <ProfileView />;
      case '/security-2fa':
        return twoFactorEnabled
          ? <TwoFactorAuthView onNavigate={handleNavigate} />
          : <DashboardView onNavigate={handleNavigate} />;
      case '/auth-security':
        return <AuthSecurityView onNavigate={handleNavigate} />;
      case '/settings':
        return <SystemSettingsView onNavigate={handleNavigate} />;
      case '/audit':
        return <AuditLogView onNavigate={handleNavigate} />;
      case '/step-form':
        return <StepFormView onNavigate={handleNavigate} />;
      case '/resource-list':
        return <ResourceListView onNavigate={handleNavigate} />;
      case '/notifications':
        return <NotificationsView onNavigate={handleNavigate} />;
      case '/result-status':
        return <ResultStatusView onNavigate={handleNavigate} />;
      default:
        return <DashboardView onNavigate={handleNavigate} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans antialiased selection:bg-indigo-500 selection:text-white transition-colors duration-300">
      {/* Sidebar navigation */}
      <Sidebar
        currentPath={currentPath}
        onNavigate={handleNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Header bar */}
        <Header
          onToggleMobileMenu={() => setMobileOpen(!mobileOpen)}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          currentPath={currentPath}
          onNavigate={handleNavigate}
        />

        {/* Dynamic View Route Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {maintenanceMode && !currentUser?.isAdministrator && <MaintenanceNotice />}
          <Suspense fallback={<div className="min-h-96 animate-pulse rounded-xl bg-slate-200/60 dark:bg-slate-800/60" />}>
            {renderActiveView()}
          </Suspense>
        </main>

        {/* Footer */}
        <footer className="px-6 py-4 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-400 flex flex-col sm:flex-row justify-between items-center gap-2">
          <div>
            © 2026 SangAdmin Enterprise Platform. 保留所有权利。
          </div>
          <div className="flex items-center space-x-4">
            <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">
              系统隐私标准
            </span>
            <span>·</span>
            <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">
              RBAC 架构规范
            </span>
            <span>·</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
              v3.5.0 Stable
            </span>
          </div>
        </footer>
      </div>

      {/* Command Palette Modal */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
      />

      {/* 独立即时通讯与智能助手模块 (可直接单行移除) */}
      <ImChatWidget onNavigate={handleNavigate} />
    </div>
  );
};
