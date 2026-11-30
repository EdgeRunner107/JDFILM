'use client';

import { cloneElement, isValidElement, type ReactNode } from 'react';
import { useSite } from './site-provider';
import { textKey } from '@/lib/typography';
export type TextPath = (string | number)[];
export type TextEdit = { label: string; path: TextPath; value: string; multiline?: boolean };
export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="edit-button" aria-label={`${label} 편집`} onClick={e => { e.stopPropagation(); e.preventDefault(); onClick(); }}><span aria-hidden="true">✎</span> 편집</button>;
}
export function Editable({ admin, label, path, value, onEdit, multiline, children, className = '' }: TextEdit & { admin: boolean; onEdit: (value: TextEdit) => void; children: ReactNode; className?: string }) {
  const { effective } = useSite();
  const key = textKey(effective, path);
  const styled = isValidElement<Record<string, unknown>>(children) ? cloneElement(children, { 'data-text': key }) : <span data-text={key}>{children}</span>;
  return <div className={`editable ${admin ? 'can-edit' : ''} ${className}`}>{styled}{admin && <EditButton label={label} onClick={() => onEdit({ label, path, value, multiline })} />}</div>;
}
