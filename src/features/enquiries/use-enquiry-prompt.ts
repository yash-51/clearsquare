'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
/** One non-blocking invitation per tab/project, after 60 seconds of active browsing. */
export function useEnquiryPrompt(projectId: string, blocked: boolean) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const elapsed = useRef(0);
  const key = `apexplot:enquiry-prompt:${projectId}`;
  const dismiss = useCallback(() => {
    setDismissed(true);
    setVisible(false);
    try {
      sessionStorage.setItem(key, 'dismissed');
    } catch {
      /* In-memory fallback. */
    }
  }, [key]);
  useEffect(() => {
    try {
      if (sessionStorage.getItem(key)) {
        setDismissed(true);
        return;
      }
    } catch {
      /* In-memory fallback. */
    }
    if (dismissed || blocked) return;
    let lastActivity = Date.now(),
      previous = Date.now();
    const activity = () => {
      lastActivity = Date.now();
    };
    const timer = setInterval(() => {
      const now = Date.now();
      if (!document.hidden && now - lastActivity < 15000)
        elapsed.current += Math.min(now - previous, 1000);
      previous = now;
      if (elapsed.current >= 60000) {
        setVisible(true);
        clearInterval(timer);
      }
    }, 1000);
    window.addEventListener('pointerdown', activity, { passive: true });
    window.addEventListener('touchmove', activity, { passive: true });
    window.addEventListener('keydown', activity);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('touchmove', activity);
      window.removeEventListener('keydown', activity);
    };
  }, [key, dismissed, blocked]);
  return { visible: visible && !blocked && !dismissed, dismiss };
}
