import React, { useState } from 'react';
import { Shield, Check, ChevronDown } from 'lucide-react';
import type { Role } from '../../../types';

interface MultiRoleSelectorProps {
  roles: Role[];
  selectedRoleIds: string[];
  onChange: (roleIds: string[]) => void;
  disabled?: boolean;
}

export const MultiRoleSelector: React.FC<MultiRoleSelectorProps> = ({
  roles,
  selectedRoleIds,
  onChange,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleRole = (roleId: string) => {
    if (disabled) return;
    if (selectedRoleIds.includes(roleId)) {
      onChange(selectedRoleIds.filter(id => id !== roleId));
    } else {
      onChange([...selectedRoleIds, roleId]);
    }
  };

  const selectedRoles = roles.filter(r => selectedRoleIds.includes(r.id));

  // Format single-line display text
  let displayText = '';
  if (selectedRoles.length === 1) {
    displayText = selectedRoles[0].name;
  } else if (selectedRoles.length > 1) {
    displayText = selectedRoles.map(r => r.name).join('、');
  }

  return (
    <div className="relative w-full">
      {/* Single-line Trigger Box */}
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`w-full h-10 px-3.5 bg-slate-50 dark:bg-slate-800 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${
          isOpen
            ? 'border-indigo-500 ring-2 ring-indigo-500/20'
            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center space-x-2 min-w-0 flex-1 mr-2">
          <Shield className="w-4 h-4 text-indigo-500 shrink-0" />
          {selectedRoles.length > 0 ? (
            <span
              className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate"
              title={selectedRoles.map(r => r.name).join('、')}
            >
              {displayText}
            </span>
          ) : (
            <span className="text-xs text-slate-400 truncate">请选择角色模型...</span>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-indigo-500' : ''
          }`}
        />
      </div>

      {/* Popover / Options List (No extra header banner, clean multiselect list) */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-60 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-xl ring-1 ring-slate-900/10 custom-scrollbar animate-fade-in">
            <div className="space-y-0.5">
              {roles.map(role => {
                const isSelected = selectedRoleIds.includes(role.id);
                return (
                  <div
                    key={role.id}
                    onClick={() => toggleRole(role.id)}
                    className={`flex items-start gap-2.5 px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border transition-all shrink-0 ${
                        isSelected
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-semibold truncate">{role.name}</span>
                        {role.isAdministrator && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-600 border border-amber-200 dark:border-amber-800 shrink-0">
                            超级管理
                          </span>
                        )}
                      </div>
                      {role.description && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {role.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
