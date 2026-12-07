import React, { createContext, useContext } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import './homeEdit.css';

/** Hàm mở form sửa; null = khách đang xem, không hiện nút nào */
export const EditContext = createContext(null);

const ICONS = { edit: Pencil, add: Plus, remove: Trash2 };

/** Nút sửa trên trang chủ. action: xem HomeEditor. compact: chỉ hiện biểu tượng. */
export function EditBtn({ action, label = 'Sửa', kind = 'edit', compact, className = '' }) {
  const open = useContext(EditContext);
  if (!open) return null;
  const Icon = ICONS[kind];
  return (
    <button type="button" className={`he-btn ${compact ? 'is-compact' : ''} ${className}`} aria-label={compact ? label : undefined} title={compact ? label : undefined} onClick={() => open(action)}>
      <Icon aria-hidden="true" />{!compact && label}
    </button>
  );
}
