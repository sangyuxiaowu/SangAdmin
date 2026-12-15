import React, { useEffect, useRef } from 'react';
import { FolderTree, X } from 'lucide-react';

export const fieldClass = 'w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all disabled:opacity-60';
export const buttonClass = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const primaryButtonClass = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed';

export const ManagementDialog: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
}> = ({ title, onClose, children, icon = <FolderTree className="w-5 h-5" /> }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}
    onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); onClose(); } }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}
    className="m-auto w-[min(94vw,512px)] max-h-[90vh] overflow-visible rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 shadow-2xl backdrop:bg-slate-900/60 backdrop:backdrop-blur-sm">
    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/50 rounded-t-2xl">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-indigo-600 dark:text-indigo-400 shrink-0">{icon}</span>
        <h2 className="text-base font-bold">{title}</h2>
      </div>
      <button type="button" aria-label="关闭" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
        <X className="w-5 h-5" />
      </button>
    </div>
    <div className="p-6 text-xs max-h-[75vh] overflow-y-auto custom-scrollbar">{children}</div>
  </dialog>;
};
