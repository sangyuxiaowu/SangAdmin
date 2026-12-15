import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { OrganizationAccessOptions } from '../api/contracts';
import type { PermissionCode } from '../types';
import { useAuth } from './AuthContext';

const OrganizationAccessContext = createContext<{
  access: OrganizationAccessOptions | null;
  can: (permission: PermissionCode, organizationId?: string | null) => boolean;
  canGlobal: (permission: PermissionCode) => boolean;
  reload: () => Promise<void>;
} | null>(null);

export const OrganizationAccessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, systemMode, hasPermission } = useAuth();
  const [access, setAccess] = useState<OrganizationAccessOptions | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const userId = currentUser?.id;
  const enabled = systemMode?.organizationEnabled === true;
  const reload = useCallback(async () => {
    const requestId = ++generation.current;
    if (!userId || !enabled) { setAccess(null); setError(''); return; }
    try {
      const response = await api.getOrganizationAccess();
      if (requestId === generation.current) { setAccess(response.data); setError(''); }
    } catch (reason) {
      if (requestId === generation.current) {
        setAccess(null);
        setError(reason instanceof Error ? reason.message : '组织授权加载失败');
      }
      throw reason;
    }
  }, [userId, enabled]);
  useEffect(() => {
    setAccess(null);
    // The error is displayed below; mutation callers also receive the rejection.
    void reload().catch(() => {});
    return () => { generation.current++; };
  }, [reload]);
  const can = (permission: PermissionCode, organizationId?: string | null) =>
    hasPermission(permission) && (!enabled || (!!organizationId && !!access?.permissions[permission]?.includes(organizationId)));
  const canGlobal = (permission: PermissionCode) =>
    hasPermission(permission) && (!enabled || !!access?.globalPermissions.includes(permission));
  return <OrganizationAccessContext.Provider value={{ access, can, canGlobal, reload }}>
    {error && <div role="alert" className="p-3 text-center bg-rose-50 text-rose-700">
      {error} <button className="underline" onClick={() => { void reload().catch(() => {}); }}>重试组织授权</button>
    </div>}
    {children}
  </OrganizationAccessContext.Provider>;
};

export const useOrganizationAccess = () => {
  const context = useContext(OrganizationAccessContext);
  if (!context) throw new Error('组织授权上下文未初始化');
  return context;
};
