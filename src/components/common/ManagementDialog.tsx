import React, { useEffect, useRef } from 'react';

export const fieldClass = 'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 disabled:opacity-60';
export const buttonClass = 'rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm disabled:opacity-50';

export const ManagementDialog: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}
    className="m-auto w-[min(94vw,640px)] max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6 shadow-xl backdrop:bg-black/40">
    <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-bold">{title}</h2>
      <button type="button" aria-label="关闭" onClick={onClose}>关闭</button></div>
    {children}
  </dialog>;
};
