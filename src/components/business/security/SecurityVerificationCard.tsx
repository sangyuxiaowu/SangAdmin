import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Fingerprint, QrCode, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
import { api } from '../../../api/client';
import type { SecurityVerificationMethod, TwoFactorVerification } from '../../../api/contracts';
import { getPasskeyErrorMessage } from '../../../utils/passkey';

export interface SecurityVerificationHandle {
  open: () => void;
}

interface SecurityVerificationCardProps {
  totpEnabled: boolean;
  hasPasskeys: boolean;
  verifiedUntilUtc: string | null;
  verificationMethod: SecurityVerificationMethod | null;
  onVerified: (verification: TwoFactorVerification) => void;
  onExpired: () => void;
}

export const SecurityVerificationCard = forwardRef<SecurityVerificationHandle, SecurityVerificationCardProps>(
  function SecurityVerificationCard(props, ref) {
    const [isOpen, setIsOpen] = useState(false);
    const [method, setMethod] = useState<'totp' | 'passkey'>(props.hasPasskeys ? 'passkey' : 'totp');
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [now, setNow] = useState(Date.now());
    const reportedExpiry = useRef<string | null>(null);
    const hasSecondFactor = props.totpEnabled || props.hasPasskeys;
    const valid = Boolean(props.verifiedUntilUtc && Date.parse(props.verifiedUntilUtc) > now);
    const secondsRemaining = valid
      ? Math.max(0, Math.ceil((Date.parse(props.verifiedUntilUtc!) - now) / 1000))
      : 0;

    useImperativeHandle(ref, () => ({
      open: () => {
        setMethod(props.hasPasskeys ? 'passkey' : 'totp');
        setCode('');
        setError('');
        setIsOpen(true);
      },
    }), [props.hasPasskeys]);

    useEffect(() => {
      if (!props.verifiedUntilUtc) return;
      const timer = window.setInterval(() => setNow(Date.now()), 1000);
      return () => window.clearInterval(timer);
    }, [props.verifiedUntilUtc]);

    useEffect(() => {
      if (!props.verifiedUntilUtc || Date.parse(props.verifiedUntilUtc) > now ||
          reportedExpiry.current === props.verifiedUntilUtc) return;
      reportedExpiry.current = props.verifiedUntilUtc;
      props.onExpired();
    }, [now, props]);

    const verifyTotp = async (event: React.FormEvent) => {
      event.preventDefault();
      setLoading(true);
      setError('');
      try {
        const response = await api.verifySecurityWithTotp(code);
        props.onVerified(response.data);
        setIsOpen(false);
        setCode('');
      } catch (verificationError) {
        setError(verificationError instanceof Error ? verificationError.message : '动态验证码无效');
      } finally {
        setLoading(false);
      }
    };

    const verifyPasskey = async () => {
      setLoading(true);
      setError('');
      try {
        const options = await api.createPasskeyManagementOptions();
        const response = await startAuthentication({ optionsJSON: options.data.options });
        const verification = await api.completePasskeyManagement(options.data.challengeToken, response);
        props.onVerified(verification.data);
        setIsOpen(false);
      } catch (verificationError) {
        setError(getPasskeyErrorMessage(verificationError));
      } finally {
        setLoading(false);
      }
    };

    const methodLabel = props.verificationMethod === 'recovery'
      ? '应急恢复'
      : props.verificationMethod === 'passkey' ? 'Passkey' : 'TOTP';

    return (
      <>
        <div className={`flex flex-col gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${
          valid
            ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
            : 'border-indigo-200/70 bg-indigo-50/60 dark:border-indigo-900 dark:bg-indigo-950/20'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              valid ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/60'
            }`}>
              {valid ? <ShieldCheck className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">安全操作验证</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {!hasSecondFactor
                  ? '尚未设置第二因素。首次绑定可直接进行，之后的安全变更需要重新验证。'
                  : valid
                    ? `${methodLabel}验证有效，剩余 ${Math.floor(secondsRemaining / 60)} 分 ${secondsRemaining % 60} 秒；到期后需重新验证。`
                    : '添加或删除 Passkey、停用 TOTP、生成恢复码前，请使用任意已有第二因素验证。'}
              </p>
            </div>
          </div>
          {hasSecondFactor && (
            <button
              type="button"
              onClick={() => {
                setMethod(props.hasPasskeys ? 'passkey' : 'totp');
                setCode('');
                setError('');
                setIsOpen(true);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-indigo-700"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{valid ? '重新验证' : '立即验证'}</span>
            </button>
          )}
        </div>

        {isOpen && createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-fade-in"
            onClick={() => !loading && setIsOpen(false)}>
            <div role="dialog" aria-modal="true" aria-labelledby="security-verification-title"
              className="w-full max-w-md space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={event => event.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 id="security-verification-title" className="text-base font-bold text-slate-900 dark:text-slate-100">验证安全操作</h3>
                    <p className="text-xs text-slate-400">验证仅在当前登录会话中有效 5 分钟</p>
                  </div>
                </div>
                <button type="button" disabled={loading} onClick={() => setIsOpen(false)} aria-label="关闭安全验证"
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={!props.hasPasskeys || loading || !browserSupportsWebAuthn()}
                  onClick={() => { setMethod('passkey'); setError(''); }}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                    method === 'passkey' ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'border-slate-200 text-slate-500 dark:border-slate-700'
                  }`}>
                  <Fingerprint className="h-4 w-4" />使用 Passkey
                </button>
                <button type="button" disabled={!props.totpEnabled || loading}
                  onClick={() => { setMethod('totp'); setError(''); }}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                    method === 'totp' ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'border-slate-200 text-slate-500 dark:border-slate-700'
                  }`}>
                  <QrCode className="h-4 w-4" />使用 TOTP
                </button>
              </div>

              {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}

              {method === 'passkey' ? (
                <div className="space-y-4 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <Fingerprint className={`h-8 w-8 ${loading ? 'animate-pulse' : ''}`} />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    调用任意已绑定的 Passkey 完成验证。此验证只授权安全管理，不会创建新的登录会话。
                  </p>
                  <button type="button" onClick={() => void verifyPasskey()} disabled={loading || !props.hasPasskeys}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                    {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />}
                    {loading ? '正在等待认证器...' : '验证 Passkey'}
                  </button>
                </div>
              ) : (
                <form onSubmit={verifyTotp} className="space-y-4">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">当前验证器动态码</label>
                  <input autoFocus required inputMode="numeric" autoComplete="one-time-code" value={code}
                    onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="请输入 6 位动态验证码" aria-label="安全验证动态码"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center font-mono text-lg tracking-[0.25em] focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950" />
                  <button type="submit" disabled={loading || code.length !== 6}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                    {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    {loading ? '正在验证...' : '验证并开启 5 分钟时限'}
                  </button>
                </form>
              )}

              <p className="text-center text-[11px] text-slate-400">
                所有第二因素均不可用时，请在登录页使用一次性恢复码进入应急恢复。
              </p>
            </div>
          </div>, document.body)}
      </>
    );
  });
