import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  KeyRound,
  Fingerprint,
  ShieldCheck,
  QrCode,
  Copy,
  Check,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
  Clock,
  Ban,
  RefreshCw,
  CheckCircle2,
  Download,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import { useAuth } from '../../../context/AuthContext';
import { useModal } from '../../../context/ModalContext';
import { api } from '../../../api/client';
import type { PasskeyItem, TwoFactorSetup, TwoFactorStatus } from '../../../api/contracts';
import { formatPasskeyDate, getPasskeyErrorMessage } from '../../../utils/passkey';
import { SecurityVerificationCard } from './SecurityVerificationCard';
import type { SecurityVerificationHandle } from './SecurityVerificationCard';

const TotpQrCodeSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 180 }) => {
  return (
    <div className="inline-block p-3 bg-white rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-md">
      <QRCodeSVG value={value} size={size} level="H" marginSize={4} title="TOTP 绑定二维码" />
    </div>
  );
};

export const TwoFactorAuthSection: React.FC = () => {
  const { currentUser, addActivityLog } = useAuth();
  const { showAlert, showConfirm } = useModal();

  // ==================== PASSKEY STATE ====================
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [isAddPasskeyModalOpen, setIsAddPasskeyModalOpen] = useState(false);
  const [newPasskeyName, setNewPasskeyName] = useState('');
  const [newPasskeyType, setNewPasskeyType] = useState<PasskeyItem['type']>('platform');
  const [isPasskeyRegistering, setIsPasskeyRegistering] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(true);
  const [isPasskeySaving, setIsPasskeySaving] = useState(false);
  const [passkeyError, setPasskeyError] = useState('');
  const isWebAuthnSupported = browserSupportsWebAuthn();

  // Edit Passkey Name
  const [editingPasskeyId, setEditingPasskeyId] = useState<string | null>(null);
  const [editPasskeyName, setEditPasskeyName] = useState('');

  // ==================== TOTP STATE ====================
  const [totpStatus, setTotpStatus] = useState<TwoFactorStatus | null>(null);
  const securityVerificationRef = useRef<SecurityVerificationHandle>(null);
  const [totpSetup, setTotpSetup] = useState<TwoFactorSetup | null>(null);
  const [isTotpLoading, setIsTotpLoading] = useState(true);
  const [showTotpDetails, setShowTotpDetails] = useState(false);
  const [totpError, setTotpError] = useState('');
  const totpEnabled = totpStatus?.enabled ?? false;
  const totpSecret = totpSetup?.sharedKey ?? '';
  const [showManualKey, setShowManualKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [totpCode, setTotpCode] = useState(['', '', '', '', '', '']);
  const [totpSecondsRemaining, setTotpSecondsRemaining] = useState(30);
  const [isVerifyingTotp, setIsVerifyingTotp] = useState(false);
  const [showBackupCodesModal, setShowBackupCodesModal] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copiedAllCodes, setCopiedAllCodes] = useState(false);

  const totpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // 30s countdown shown by the authenticator application.
  useEffect(() => {
    const timer = setInterval(() => {
      const sec = 30 - (Math.floor(Date.now() / 1000) % 30);
      setTotpSecondsRemaining(sec);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    void api.getTwoFactorStatus()
      .then(response => {
        if (!active) return;
        setTotpStatus(response.data);
      })
      .catch(loadError => {
        if (active) setTotpError(loadError instanceof Error ? loadError.message : '无法读取双因素认证状态');
      })
      .finally(() => { if (active) setIsTotpLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void api.getPasskeys()
      .then(response => { if (active) setPasskeys(response.data); })
      .catch(loadError => {
        if (active) setPasskeyError(loadError instanceof Error ? loadError.message : '无法读取 Passkey 列表');
      })
      .finally(() => { if (active) setIsPasskeyLoading(false); });
    return () => { active = false; };
  }, []);

  const handleToggleTotpDetails = async () => {
    if (showTotpDetails) {
      setShowTotpDetails(false);
      setTotpCode(['', '', '', '', '', '']);
      setShowManualKey(false);
      return;
    }
    if (!totpEnabled && passkeys.length > 0 && !ensureSecurityVerification()) return;
    setShowTotpDetails(true);
    if (totpEnabled || totpSetup) return;
    setIsTotpLoading(true);
    setTotpError('');
    try {
      const response = await api.beginTwoFactorSetup();
      setTotpSetup(response.data);
    } catch (error) {
      setTotpError(error instanceof Error ? error.message : '无法读取验证器密钥');
    } finally {
      setIsTotpLoading(false);
    }
  };

  const refreshSecurityStatus = async () => {
    const response = await api.getTwoFactorStatus();
    setTotpStatus(response.data);
  };

  const hasSecondFactor = totpEnabled || (totpStatus?.hasPasskeys ?? passkeys.length > 0);
  const ensureSecurityVerification = () => {
    if (totpStatus?.verifiedUntilUtc && Date.parse(totpStatus.verifiedUntilUtc) > Date.now()) return true;
    securityVerificationRef.current?.open();
    return false;
  };

  const clearExpiredVerification = () => {
    setTotpStatus(previous => previous
      ? { ...previous, verifiedUntilUtc: null, verificationMethod: null }
      : previous);
  };

  // ---------------- Handlers for Passkey ----------------
  const handleOpenAddPasskey = () => {
    if (hasSecondFactor && !ensureSecurityVerification()) return;
    if (!isWebAuthnSupported) {
      showAlert({ title: '浏览器不支持', message: '请使用支持 WebAuthn 的现代浏览器，并通过 HTTPS 或 localhost 访问。', type: 'warning' });
      return;
    }
    setNewPasskeyName('');
    setNewPasskeyType('platform');
    setPasskeyError('');
    setIsPasskeyRegistering(false);
    setIsAddPasskeyModalOpen(true);
  };

  const handleRegisterPasskey = async () => {
    const finalName = newPasskeyName.trim() || (newPasskeyType === 'platform' ? '本机 Passkey' : '外部安全密钥');
    setIsPasskeyRegistering(true);
    setPasskeyError('');
    try {
      const options = await api.createPasskeyRegistrationOptions(newPasskeyType);
      const response = await startRegistration({ optionsJSON: options.data.options });
      const completed = await api.completePasskeyRegistration({
        challengeToken: options.data.challengeToken,
        name: finalName,
        response,
      });
      const { credential, recoveryCodes: generatedCodes } = completed.data;
      setPasskeys(previous => [credential, ...previous]);
      setTotpStatus(previous => previous ? {
        ...previous,
        hasPasskeys: true,
        recoveryCodesRemaining: generatedCodes.length > 0 ? generatedCodes.length : previous.recoveryCodesRemaining,
      } : previous);
      if (generatedCodes.length > 0) {
        setBackupCodes(generatedCodes);
        setShowBackupCodesModal(true);
      }
      setIsAddPasskeyModalOpen(false);
      addActivityLog('添加 Passkey', `成功绑定了 Passkey 凭据「${finalName}」`, 'success');
      if (generatedCodes.length === 0) {
        showAlert({
          title: 'Passkey 绑定成功',
          message: `凭据「${finalName}」已成功添加到您的账号，可用于无密码快速登录与 2FA 验证。`,
          type: 'success'
        });
      }
    } catch (error) {
      setPasskeyError(getPasskeyErrorMessage(error));
    } finally {
      setIsPasskeyRegistering(false);
    }
  };

  const handleDeletePasskey = (item: PasskeyItem) => {
    if (!ensureSecurityVerification()) return;
    showConfirm({
      title: '删除 Passkey 凭据',
      message: `确定要移除 Passkey 凭据「${item.name}」吗？移除后服务器将不再接受该凭据登录。`,
      type: 'danger',
      confirmText: '确定删除',
      onConfirm: async () => {
        setPasskeyError('');
        try {
          await api.deletePasskey(item.id);
          setPasskeys(previous => previous.filter(key => key.id !== item.id));
          await refreshSecurityStatus();
          addActivityLog('删除 Passkey', `移除了 Passkey 凭据「${item.name}」`, 'warning');
          showAlert({ title: '已移除', message: `凭据「${item.name}」已成功移除。`, type: 'info' });
        } catch (error) {
          setPasskeyError(getPasskeyErrorMessage(error));
        }
      }
    });
  };

  const handleSaveRenamePasskey = async (id: string) => {
    const name = editPasskeyName.trim();
    if (!name) return;
    setIsPasskeySaving(true);
    setPasskeyError('');
    try {
      const response = await api.renamePasskey(id, name);
      setPasskeys(previous => previous.map(key => key.id === id ? response.data : key));
      setEditingPasskeyId(null);
      showAlert({ title: '修改成功', message: 'Passkey 凭据名称已更新！', type: 'success' });
    } catch (error) {
      setPasskeyError(getPasskeyErrorMessage(error));
    } finally {
      setIsPasskeySaving(false);
    }
  };

  // ---------------- Handlers for TOTP ----------------
  const handleCopySecretKey = () => {
    void navigator.clipboard.writeText(totpSecret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleTotpCodeChange = (index: number, val: string) => {
    const cleanVal = val.replace(/\D/g, '').slice(-1);
    const newCode = [...totpCode];
    newCode[index] = cleanVal;
    setTotpCode(newCode);

    if (cleanVal && index < 5) {
      totpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleTotpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !totpCode[index] && index > 0) {
      totpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleTotpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const newCode = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      newCode[i] = pasted[i];
    }
    setTotpCode(newCode);

    const focusIdx = Math.min(pasted.length, 5);
    totpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyAndEnableTotp = async () => {
    const fullCode = totpCode.join('');
    if (fullCode.length < 6) {
      showAlert({
        title: '请输入完整验证码',
        message: '请在上方 6 个输入框中完整填写 Authenticator 应用程序中显示的 6 位动态验证码。',
        type: 'warning'
      });
      return;
    }

    setIsVerifyingTotp(true);
    setTotpError('');
    try {
      const response = await api.completeTwoFactorSetup(fullCode);
      setTotpStatus(previous => ({
        enabled: true,
        recoveryCodesRemaining: response.data.recoveryCodes.length > 0
          ? response.data.recoveryCodes.length
          : previous?.recoveryCodesRemaining ?? 0,
        verifiedUntilUtc: previous?.verifiedUntilUtc ?? null,
        verificationMethod: previous?.verificationMethod ?? null,
        hasPasskeys: previous?.hasPasskeys ?? passkeys.length > 0,
      }));
      setTotpCode(['', '', '', '', '', '']);
      if (response.data.recoveryCodes.length > 0) {
        setBackupCodes(response.data.recoveryCodes);
        setShowBackupCodesModal(true);
      }
      addActivityLog('启用 TOTP', '成功配置并激活了基于时间的一次性密码 (TOTP) 双因素身份验证', 'success');
    } catch (error) {
      setTotpError(error instanceof Error ? error.message : '动态验证码无效');
    } finally {
      setIsVerifyingTotp(false);
    }
  };

  const handleRotateRecoveryCodes = () => {
    if (!ensureSecurityVerification()) return;
    showConfirm({
      title: (totpStatus?.recoveryCodesRemaining ?? 0) > 0 ? '重新生成恢复码' : '生成恢复码',
      message: (totpStatus?.recoveryCodesRemaining ?? 0) > 0
        ? '生成后，所有旧恢复码会立即失效。恢复码独立于 TOTP 和 Passkey，请妥善保存。'
        : '将生成 10 个一次性恢复码，用于所有第二因素不可用时的应急恢复。',
      type: 'warning',
      confirmText: '生成并替换旧码',
      onConfirm: async () => {
        setIsVerifyingTotp(true);
        setTotpError('');
        try {
          const response = await api.regenerateTwoFactorRecoveryCodes();
          setBackupCodes(response.data.recoveryCodes);
          setTotpStatus(previous => previous ? {
            ...previous,
            recoveryCodesRemaining: response.data.recoveryCodes.length,
          } : previous);
          setShowBackupCodesModal(true);
          addActivityLog('轮换恢复码', '旧恢复码已失效并生成了独立账号恢复码', 'warning');
        } catch (error) {
          setTotpError(error instanceof Error ? error.message : '无法重新生成恢复码');
          if (error instanceof Error && error.message.includes('验证')) clearExpiredVerification();
        } finally {
          setIsVerifyingTotp(false);
        }
      }
    });
  };

  const handleDisableTotp = () => {
    if (!ensureSecurityVerification()) return;
    showConfirm({
      title: '停用 TOTP 验证',
      message: '停用 TOTP 后，登录时将不再要求输入动态验证码，账号安全性将有所降低。确定要停用吗？',
      type: 'danger',
      confirmText: '确定停用',
      onConfirm: async () => {
        setIsVerifyingTotp(true);
        setTotpError('');
        try {
          await api.disableTwoFactor();
          await refreshSecurityStatus();
          const setup = await api.beginTwoFactorSetup();
          setTotpSetup(setup.data);
          setTotpCode(['', '', '', '', '', '']);
          addActivityLog('停用 TOTP', '停用了基于时间的一次性密码 (TOTP) 双因素身份验证', 'warning');
          showAlert({ title: '已停用 TOTP', message: 'TOTP 双因素身份验证已成功关闭。', type: 'info' });
        } catch (error) {
          setTotpError(error instanceof Error ? error.message : '无法停用 TOTP');
        } finally {
          setIsVerifyingTotp(false);
        }
      }
    });
  };

  const handleCopyAllBackupCodes = () => {
    const text = `SangAdmin 2FA 应急恢复备用码 (每个仅限使用一次):\n\n${backupCodes.join('\n')}\n\n账号: ${currentUser?.email || 'admin@sang.cool'}\n生成时间: ${new Date().toLocaleString()}`;
    void navigator.clipboard.writeText(text);
    setCopiedAllCodes(true);
    setTimeout(() => setCopiedAllCodes(false), 2000);
  };

  const handleDownloadBackupCodes = () => {
    const text = `SangAdmin 2FA 应急恢复备用码 (每个仅限使用一次):\n\n${backupCodes.join('\n')}\n\n账号: ${currentUser?.email || 'admin@sang.cool'}\n生成时间: ${new Date().toLocaleString()}`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sang-2fa-backup-codes-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const account = totpSetup?.account || currentUser?.email || 'admin@sang.cool';
  const otpauthUrl = totpSetup?.authenticatorUri ?? '';

  return (
    <div className="space-y-8 animate-fade-in">
      <SecurityVerificationCard
        ref={securityVerificationRef}
        totpEnabled={totpEnabled}
        hasPasskeys={totpStatus?.hasPasskeys ?? passkeys.length > 0}
        verifiedUntilUtc={totpStatus?.verifiedUntilUtc ?? null}
        verificationMethod={totpStatus?.verificationMethod ?? null}
        onVerified={verification => {
          setTotpStatus(previous => previous ? {
            ...previous,
            verifiedUntilUtc: verification.validUntilUtc,
            verificationMethod: verification.method,
          } : previous);
        }}
        onExpired={clearExpiredVerification}
      />

      {/* ============================================================ */}
      {/* SECTION 1: PASSKEY */}
      {/* ============================================================ */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="space-y-1">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Fingerprint className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Passkey
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              Passkey 是一种网络认证凭据，可通过指纹、面部识别、设备密码或 PIN 码验证身份。它们可用作密码替代品或二步验证方法。
            </p>
          </div>

          <button
            onClick={handleOpenAddPasskey}
            disabled={!isWebAuthnSupported}
            title={isWebAuthnSupported ? '绑定新的 Passkey' : '当前浏览器不支持 WebAuthn'}
            className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition-all shrink-0 active:scale-95 disabled:opacity-50 disabled:active:scale-100"
          >
            <Plus className="w-4 h-4" />
            <span>添加 Passkey</span>
          </button>
        </div>

        {/* 你的 Passkeys */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
              你的 Passkeys
            </h3>
            {passkeys.length > 0 && (
              <span className="text-xs text-slate-400">已绑定 {passkeys.length} 个凭据</span>
            )}
          </div>

          {passkeyError && !isAddPasskeyModalOpen && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{passkeyError}</p>
          )}
          {isPasskeyLoading ? (
            <div className="py-12 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center gap-2 text-sm text-slate-400">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>正在读取 Passkey 凭据...</span>
            </div>
          ) : passkeys.length === 0 ? (
            /* 暂无数据 */
            <div className="py-12 px-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-1">
                <Fingerprint className="w-6 h-6 stroke-1" />
              </div>
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                暂无数据
              </div>
              <p className="text-xs text-slate-400 max-w-sm">
                当前账号尚未绑定任何 Passkey 设备凭据。点击右上角「添加 Passkey」即可绑定当前设备的生物识别或安全钥匙。
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              {passkeys.map(pk => {
                const isEditing = editingPasskeyId === pk.id;
                return (
                  <div
                    key={pk.id}
                    className="p-4 bg-white dark:bg-slate-900/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                        {pk.type === 'platform' ? (
                          <Fingerprint className="w-5 h-5 text-indigo-500" />
                        ) : (
                          <KeyRound className="w-5 h-5 text-amber-500" />
                        )}
                      </div>

                      <div className="min-w-0">
                        {isEditing ? (
                          <div className="flex items-center space-x-2">
                            <input
                              type="text"
                              value={editPasskeyName}
                              onChange={e => setEditPasskeyName(e.target.value)}
                              className="text-xs sm:text-sm font-semibold bg-white dark:bg-slate-800 border border-indigo-500 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200 focus:outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => void handleSaveRenamePasskey(pk.id)}
                              disabled={isPasskeySaving}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded disabled:opacity-50"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setEditingPasskeyId(null)}
                              className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2">
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {pk.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              {pk.type === 'platform' ? '本机 Passkey' : '硬件安全钥匙'}
                            </span>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 mt-1">
                          <span>添加于: {formatPasskeyDate(pk.createdAt)}</span>
                          <span>·</span>
                          <span>最近使用: {formatPasskeyDate(pk.lastUsedAt)}</span>
                          <span>·</span>
                          <span className="font-mono text-[10px]" title={pk.credentialId}>
                            {pk.credentialId.length > 20 ? `${pk.credentialId.slice(0, 12)}…${pk.credentialId.slice(-6)}` : pk.credentialId}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      {!isEditing && (
                        <button
                          onClick={() => {
                            setEditingPasskeyId(pk.id);
                            setEditPasskeyName(pk.name);
                          }}
                          className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                          title="重命名"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDeletePasskey(pk)}
                        className="p-2 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
                        title="删除凭据"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* SECTION 2: TOTP */}
      {/* ============================================================ */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="space-y-1">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <QrCode className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                TOTP
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              TOTP 是一种使用基于时间的一次性密码算法的双因素身份验证方法。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isTotpLoading ? (
              <span className="text-xs text-slate-400">正在读取 TOTP 状态...</span>
            ) : totpEnabled ? (
              <div className="flex items-center space-x-2">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>已启用 TOTP 验证</span>
                </span>
              </div>
            ) : (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>当前用户未启用 TOTP 验证</span>
              </span>
            )}
            <button
              type="button"
              disabled={isTotpLoading || !totpStatus || isVerifyingTotp}
              onClick={() => void handleToggleTotpDetails()}
              aria-expanded={showTotpDetails}
              aria-controls="totp-details"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-950/60 dark:text-indigo-400"
            >
              {showTotpDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {showTotpDetails ? '收起' : totpEnabled ? '管理 TOTP' : '设置 TOTP'}
            </button>
          </div>
        </div>

        {totpError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{totpError}</p>}

        {/* Steps & Guidance */}
        {showTotpDetails && <div id="totp-details" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left instructions and QR Code */}
          <div className="lg:col-span-6 min-w-0 space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <p className="leading-relaxed font-medium">
                  要启用该功能，您需要在手机上安装 Google 或 Microsoft Authenticator 应用程序。
                </p>
              </div>

              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <p className="leading-relaxed font-medium">
                  用手机扫描二维码，将账户添加到应用程序中。
                </p>
              </div>
            </div>

            {/* QR Code Container */}
            {!totpEnabled && totpSetup && (
            <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <TotpQrCodeSvg value={otpauthUrl} size={180} />

              <div className="text-center">
                <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                  {account}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  兼容 Google Authenticator / 微软验证器 / 1Password / 微信小程序
                </div>
              </div>
            </div>
            )}

            {/* 无法扫描？使用文本密钥绑定 */}
            {!totpEnabled && totpSetup && <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowManualKey(!showManualKey)}
                className="w-full px-4 py-3 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 transition-colors"
              >
                <span>无法扫描？使用文本密钥绑定</span>
                {showManualKey ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showManualKey && (
                <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200/60 dark:border-slate-800 space-y-3 text-xs animate-fade-in">
                  <div className="space-y-1">
                    <div className="text-slate-400">账户名 / Account</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {account}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-slate-400">文本密钥 / Secret Key (Base32)</div>
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1 break-all font-mono font-bold text-sm bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100">
                        {totpSecret}
                      </div>
                      <button
                        onClick={handleCopySecretKey}
                        aria-label={copiedKey ? '密钥已复制' : '复制密钥'}
                        title={copiedKey ? '密钥已复制' : '复制密钥'}
                        className="h-9 w-9 shrink-0 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 rounded-xl flex items-center justify-center transition-all"
                      >
                        {copiedKey ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-500" />
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-slate-400">
                    <div>类型: 基于时间 (TOTP)</div>
                    <div>算法: SHA-1</div>
                    <div>周期: 30 秒 (6 位)</div>
                  </div>
                </div>
              )}
            </div>}
          </div>

          {/* Right Verification and Status Panel */}
          <div className="lg:col-span-6 min-w-0 space-y-5 p-5 sm:p-6 rounded-2xl bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200/80 dark:border-slate-800">
            <div className="space-y-1">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex flex-wrap gap-2 items-center justify-between">
                <span>{totpEnabled ? 'TOTP 验证器已启用' : '输入应用程序中的代码：'}</span>
                <span className="flex items-center space-x-1 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{totpSecondsRemaining}s 刷新周期</span>
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totpEnabled
                  ? '停用 TOTP 需要通过页面顶部的统一安全验证，独立恢复码不会被删除。'
                  : '请打开手机验证器应用，将显示的 6 位实时动态验证码填入下方：'}
              </p>
            </div>

            {!totpEnabled ? (
              <>
                <div className="grid w-full max-w-sm grid-cols-6 gap-2" onPaste={handleTotpPaste}>
                  {totpCode.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={el => { totpInputRefs.current[idx] = el; }}
                      aria-label={`验证码第 ${idx + 1} 位`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digit}
                      onChange={e => handleTotpCodeChange(idx, e.target.value)}
                      onKeyDown={e => handleTotpKeyDown(idx, e)}
                      className="min-w-0 w-full h-13 sm:h-14 text-center text-xl font-bold font-mono bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-600 dark:focus:border-indigo-500 focus:outline-none text-slate-900 dark:text-slate-100 shadow-sm transition-all"
                    />
                  ))}
                </div>
                <button
                  type="button"
                  disabled={isVerifyingTotp || isTotpLoading || !totpSetup}
                  onClick={handleVerifyAndEnableTotp}
                  className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
                >
                  {isVerifyingTotp ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{isVerifyingTotp ? '正在校验验证码...' : '验证并启用 TOTP'}</span>
                </button>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-start space-x-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">动态验证码可用于登录和安全管理</div>
                    <div className="mt-0.5 text-[11px] opacity-90">恢复码已独立管理，停用 TOTP 不会影响剩余恢复码。</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isVerifyingTotp}
                  onClick={handleDisableTotp}
                  className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>停用 TOTP 验证</span>
                </button>
              </div>
            )}
          </div>
        </div>}
      </div>

      <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">恢复码</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
                独立于 TOTP 与 Passkey。所有第二因素均不可用时，可在登录页通过密码和恢复码修复安全凭据。
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!hasSecondFactor || isVerifyingTotp || isTotpLoading}
            onClick={handleRotateRecoveryCodes}
            className="inline-flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 border border-amber-200 dark:border-amber-900 text-xs font-semibold disabled:opacity-50"
          >
            <KeyRound className="w-4 h-4" />
            <span>{(totpStatus?.recoveryCodesRemaining ?? 0) > 0 ? '重新生成恢复码' : '生成恢复码'}</span>
          </button>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 px-4 py-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">当前剩余一次性恢复码</span>
          <span className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200">{totpStatus?.recoveryCodesRemaining ?? 0} 个</span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: ADD PASSKEY MODAL (FULL SCREEN PORTAL) */}
      {/* ============================================================ */}
      {isAddPasskeyModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
            onClick={() => !isPasskeyRegistering && setIsAddPasskeyModalOpen(false)}
          >
            <div
              className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      添加 Passkey 凭据
                    </h3>
                    <p className="text-xs text-slate-400">
                      使用当前设备的生物识别或外部安全密钥
                    </p>
                  </div>
                </div>
                {!isPasskeyRegistering && (
                  <button
                    onClick={() => setIsAddPasskeyModalOpen(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              {isPasskeyRegistering ? (
                <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="relative w-16 h-16 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 animate-pulse">
                    <Fingerprint className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      正在等待认证器验证...
                    </div>
                    <p className="text-xs text-slate-400 max-w-xs">
                      请在浏览器提示中使用本机生物识别、设备 PIN 或外部安全密钥完成验证
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  {passkeyError && (
                    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{passkeyError}</p>
                  )}
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-800 dark:text-slate-200">
                      凭据备注名称
                    </label>
                    <input
                      type="text"
                      placeholder="例如：MacBook Pro Touch ID / 办公电脑 PIN"
                      value={newPasskeyName}
                      onChange={e => setNewPasskeyName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:border-indigo-600 focus:outline-none transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-800 dark:text-slate-200">
                      认证器类别
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { type: 'platform' as const, label: '本机 Passkey', hint: '生物识别或设备 PIN', icon: Fingerprint },
                        { type: 'security_key' as const, label: '外部安全密钥', hint: 'USB / NFC / BLE', icon: KeyRound }
                      ].map(item => {
                        const Icon = item.icon;
                        const isSelected = newPasskeyType === item.type;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => setNewPasskeyType(item.type)}
                            className={`p-3 rounded-xl border flex items-center space-x-2.5 transition-all text-left ${
                              isSelected
                                ? 'bg-indigo-50/80 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold'
                                : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>
                              <span className="block">{item.label}</span>
                              <span className="mt-0.5 block text-[10px] font-normal opacity-70">{item.hint}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsAddPasskeyModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRegisterPasskey()}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md shadow-indigo-600/20 transition-all flex items-center space-x-1.5"
                    >
                      <Fingerprint className="w-4 h-4" />
                      <span>验证并创建 Passkey</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* ============================================================ */}
      {/* MODAL 2: BACKUP RECOVERY CODES MODAL (FULL SCREEN PORTAL) */}
      {/* ============================================================ */}
      {showBackupCodesModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
            onClick={() => { setShowBackupCodesModal(false); setBackupCodes([]); }}
          >
            <div
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-7 space-y-5"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      2FA 应急备用恢复码
                    </h3>
                    <p className="text-xs text-slate-400">
                      当您的手机或认证器不可用时，可在登录页使用恢复码应急恢复
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => { setShowBackupCodesModal(false); setBackupCodes([]); }}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/80 flex items-start space-x-2.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  每个备用码仅能使用一次。请妥善保存到受密码保护的密码管理器或打印成纸质备份。
                </div>
              </div>

              {/* Codes Grid */}
              <div className="grid grid-cols-2 gap-2.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 font-mono text-center text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                {backupCodes.map((code, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-700/60 tracking-wider"
                  >
                    {code}
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleCopyAllBackupCodes}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center space-x-1.5 transition-colors"
                  >
                    {copiedAllCodes ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>已复制全部</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>复制全部</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleDownloadBackupCodes}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center space-x-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>下载文本 (.txt)</span>
                  </button>
                </div>

                <button
                  onClick={() => { setShowBackupCodesModal(false); setBackupCodes([]); }}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all"
                >
                  我已妥善保存
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
