import type { HTMLAttributes, ReactNode, TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { Avatar, Skeleton } from '@/components/shared/states';
import { IconButton, DropdownMenu, Input, Label, Textarea, Select, Checkbox, RadioGroup, Switch, Tooltip } from './catalog-controls';

export { Avatar, Checkbox, DropdownMenu, IconButton, Input, Label, RadioGroup, Select, Skeleton, Switch, Textarea, Tooltip };

export function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`catalog-panel ${className}`} />;
}

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground ${className}`}>{children}</span>;
}

export function Separator({ className = '' }: { className?: string }) {
  return <hr className={`border-0 border-t border-border ${className}`} />;
}

export function Table({ className = '', ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <div className="catalog-table-wrap"><table {...props} className={`catalog-table ${className}`} /></div>;
}

export function TableHeader(props: HTMLAttributes<HTMLTableSectionElement>) { return <thead {...props} />; }
export function TableBody(props: HTMLAttributes<HTMLTableSectionElement>) { return <tbody {...props} />; }
export function TableRow(props: HTMLAttributes<HTMLTableRowElement>) { return <tr {...props} />; }
export function TableHead(props: ThHTMLAttributes<HTMLTableCellElement>) { return <th scope="col" {...props} />; }
export function TableCell(props: TdHTMLAttributes<HTMLTableCellElement>) { return <td {...props} />; }

export function Toast({ open, children, label = 'Notificación' }: { open: boolean; children: ReactNode; label?: string }) {
  return <div className="toast-demo" role="status" aria-live="polite" aria-label={label} hidden={!open}>{children}</div>;
}
