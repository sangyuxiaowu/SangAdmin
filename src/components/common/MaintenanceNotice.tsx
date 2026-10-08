import { Wrench } from 'lucide-react';

export const MaintenanceNotice = () => (
  <section role="alert" className="mb-4 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
    <Wrench className="mt-0.5 h-5 w-5 shrink-0" />
    <div className="min-w-0">
      <h2 className="text-sm font-semibold">503 · 系统维护中</h2>
      <p className="mt-1 text-xs leading-relaxed">暂时无法登录或提交更改，请稍后重新登录。</p>
    </div>
  </section>
);