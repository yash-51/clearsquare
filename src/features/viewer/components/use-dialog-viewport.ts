'use client';
import { useEffect, type RefObject } from 'react';

/** Keep the active sheet inside the visible viewport when a phone keyboard opens. */
export function useDialogViewport(dialog: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const viewport = window.visualViewport;
    if (!element || !viewport) return;
    const update = () => {
      element.style.setProperty('--dialog-visible-height', `${viewport.height}px`);
      element.style.setProperty('--dialog-visible-top', `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      element.style.removeProperty('--dialog-visible-height');
      element.style.removeProperty('--dialog-visible-top');
    };
  }, [dialog, open]);
}
