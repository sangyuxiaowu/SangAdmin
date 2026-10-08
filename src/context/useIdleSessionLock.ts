import { useEffect, useState } from 'react';

const lockedKey = 'sang_session_locked';
const activityKey = 'sang_last_activity';

export const useIdleSessionLock = (userId: string | undefined, timeoutMinutes: number | undefined) => {
  const [isLocked, setIsLocked] = useState(() => sessionStorage.getItem(lockedKey) === 'true');

  const resetLock = () => {
    sessionStorage.removeItem(lockedKey);
    sessionStorage.setItem(activityKey, String(Date.now()));
    setIsLocked(false);
  };

  useEffect(() => {
    if (!userId || !timeoutMinutes || isLocked) return;
    const timeout = timeoutMinutes * 60000;
    let lastActivity = Number(sessionStorage.getItem(activityKey)) || Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const lock = () => {
      sessionStorage.setItem(lockedKey, 'true');
      setIsLocked(true);
    };
    const schedule = () => {
      clearTimeout(timer);
      const remaining = timeout - (Date.now() - lastActivity);
      if (remaining <= 0) lock();
      else timer = setTimeout(lock, remaining);
    };
    const recordActivity = () => {
      if (Date.now() - lastActivity >= timeout) { lock(); return; }
      if (Date.now() - lastActivity < 1000) return;
      lastActivity = Date.now();
      sessionStorage.setItem(activityKey, String(lastActivity));
      schedule();
    };
    const resume = () => { if (document.visibilityState === 'visible') schedule(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];
    events.forEach(event => window.addEventListener(event, recordActivity, { passive: true }));
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    schedule();
    return () => {
      clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event, recordActivity));
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [userId, timeoutMinutes, isLocked]);

  return { isLocked, resetLock };
};