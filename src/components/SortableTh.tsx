import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export type SortDirection = 'asc' | 'desc';

export interface SortState<K extends string = string> {
  key: K;
  dir: SortDirection;
}

export function toggleSort<K extends string>(
  current: SortState<K> | null,
  key: K,
  defaultDir: SortDirection = 'asc'
): SortState<K> {
  if (current && current.key === key) {
    return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  return { key, dir: defaultDir };
}

export function sortRows<T>(
  rows: T[],
  sort: SortState<string> | null,
  getters: Record<string, (row: T) => string | number | boolean | undefined | null>
): T[] {
  if (!sort) return rows;
  const getter = getters[sort.key];
  if (!getter) return rows;
  const mult = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = getter(a);
    const vb = getter(b);
    if (va === vb) return 0;
    if (va === undefined || va === null || va === '') return 1;
    if (vb === undefined || vb === null || vb === '') return -1;
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * mult;
    }
    if (typeof va === 'boolean' && typeof vb === 'boolean') {
      return (Number(va) - Number(vb)) * mult;
    }
    return String(va).localeCompare(String(vb), undefined, {
      numeric: true,
      sensitivity: 'base',
    }) * mult;
  });
}

interface SortableThProps<K extends string> {
  label: string;
  sortKey: K;
  sort: SortState<K> | null;
  onSort: (key: K) => void;
  className?: string;
  align?: 'left' | 'right' | 'center';
}

export function SortableTh<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  className = 'px-4 py-3',
  align = 'left',
}: SortableThProps<K>) {
  const isActive = sort?.key === sortKey;
  const justifyClass =
    align === 'right'
      ? 'justify-end'
      : align === 'center'
      ? 'justify-center'
      : 'justify-start';

  return (
    <th className={className}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex w-full items-center gap-1 select-none font-semibold uppercase tracking-wider transition hover:text-slate-900 ${justifyClass} ${
          isActive ? 'text-amber-700' : ''
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sort?.dir === 'asc' ? (
            <ArrowUp className="h-3 w-3 shrink-0 text-amber-600" />
          ) : (
            <ArrowDown className="h-3 w-3 shrink-0 text-amber-600" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-400" />
        )}
      </button>
    </th>
  );
}
