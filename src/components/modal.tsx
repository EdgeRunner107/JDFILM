'use client';

import { useEffect, useRef, useId, type ReactNode } from 'react';
import { useSite } from './site-provider';
export function Modal({ title, onClose, children, className = '', dirty = false, busy = false }: { title: ReactNode; onClose: () => void; children: ReactNode; className?: string; dirty?: boolean; busy?: boolean }) {
  const { saving: dbSaving } = useSite(); const saving = dbSaving || busy;
  const ref = useRef<HTMLDialogElement>(null), onCloseRef = useRef(onClose), id = useId();
  onCloseRef.current = onClose;
  useEffect(() => {
    const node = ref.current!; const focus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow, scroll = window.scrollY;
    document.body.style.overflow = 'hidden'; node.showModal();
    return () => {
      node.close(); document.body.style.overflow = overflow; window.scrollTo(0, scroll);
      if (focus?.isConnected) focus.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', leave); return () => window.removeEventListener('beforeunload', leave);
  }, [dirty]);
  return <dialog ref={ref} className={`dialog ${className}`} aria-labelledby={id} aria-busy={saving} onCancel={e => { e.preventDefault(); if (!saving) onCloseRef.current(); }} onClick={e => {
    if (saving) return;
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onCloseRef.current();
  }}>
    <div className="dialog-heading"><h2 id={id}>{title}</h2><button className="dialog-close" aria-label="닫기" disabled={saving} onClick={onClose}>×</button></div>
    <fieldset disabled={saving} className="modal-content">{children}</fieldset>
  </dialog>;
}
