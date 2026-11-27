'use client';

import { type ReactNode } from 'react';
export type TextPath = (string | number)[];
export type TextEdit = { label: string; path: TextPath; value: string; multiline?: boolean };
export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="edit-button" aria-label={`${label} 편집`} onClick={e => { e.stopPropagation(); e.preventDefault(); onClick(); }}><span aria-hidden="true">✎</span> 편집</button>;
}
export function Editable({ admin, label, path, value, onEdit, multiline, children, className = '' }: TextEdit & { admin: boolean; onEdit: (value: TextEdit) => void; children: ReactNode; className?: string }) {
  return <div className={`editable ${admin ? 'can-edit' : ''} ${className}`}>{children}{admin && <EditButton label={label} onClick={() => onEdit({ label, path, value, multiline })} />}</div>;
}
