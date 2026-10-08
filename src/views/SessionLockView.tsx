import { useState } from 'react';
import { LockKeyhole, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MaintenanceNotice } from '../components/common/MaintenanceNotice';

export const SessionLockView = () => {
  const { currentUser, login, loginError, logout, maintenanceMode } = useAuth();
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <section className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <img src={currentUser?.avatar} alt={currentUser?.name} className="mx-auto h-16 w-16 rounded-full object-cover" />
        <h1 className="mt-4 text-center text-lg font-semibold text-slate-900 dark:text-white">会话已锁定</h1>
        <p className="mt-1 text-center text-sm text-slate-500">{currentUser?.name}</p>
        <form className="mt-6 space-y-4" onSubmit={async event => {
          event.preventDefault();
          if (!currentUser || pending) return;
          setPending(true);
          await login(currentUser.username, password);
          setPassword('');
          setPending(false);
        }}>
          {maintenanceMode && <MaintenanceNotice />}
          {loginError && !maintenanceMode && <p role="alert" className="text-sm text-rose-600">{loginError}</p>}
          <label className="block text-sm text-slate-700 dark:text-slate-200">当前账号密码
            <input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700" />
          </label>
          <button disabled={pending} type="submit" className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            <LockKeyhole className="h-4 w-4" />{pending ? '正在验证...' : '解锁'}
          </button>
          <button type="button" onClick={logout} className="flex w-full items-center justify-center gap-2 py-2 text-sm text-slate-500">
            <LogOut className="h-4 w-4" />退出登录
          </button>
        </form>
      </section>
    </main>
  );
};