import { useState } from 'react';
import {
  X,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  PipelineStage,
  SolarLead,
  StageColor,
  STAGE_COLOR_CLASSES,
} from '../types';

interface StageManagerModalProps {
  stages: PipelineStage[];
  leads: SolarLead[];
  onClose: () => void;
  onAddStage: (name: string, color: StageColor) => Promise<void>;
  onUpdateStage: (id: string, name: string, color: StageColor) => Promise<void>;
  onReorderStages: (reordered: PipelineStage[]) => Promise<void>;
  onDeleteStage: (id: string) => Promise<void>;
}

const COLOR_OPTIONS: StageColor[] = [
  'slate',
  'blue',
  'indigo',
  'amber',
  'orange',
  'teal',
  'emerald',
  'cyan',
  'violet',
  'lime',
  'green',
  'rose',
];

export function StageManagerModal({
  stages,
  leads,
  onClose,
  onAddStage,
  onUpdateStage,
  onReorderStages,
  onDeleteStage,
}: StageManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<StageColor>('blue');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<StageColor>('blue');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const leadCountForStage = (stageId: string) =>
    leads.filter((l) => l.stageId === stageId).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError('');
    try {
      await onAddStage(newName.trim(), newColor);
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add stage');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (st: PipelineStage) => {
    setEditingId(st.id);
    setEditName(st.name);
    setEditColor(st.color);
  };

  const saveEdit = async (id: string) => {
    if (!editName.trim()) return;
    setBusy(true);
    setError('');
    try {
      await onUpdateStage(id, editName.trim(), editColor);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stage');
    } finally {
      setBusy(false);
    }
  };

  const moveStage = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    const copy = [...stages];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    const reordered = copy.map((s, idx) => ({ ...s, order: idx }));
    setBusy(true);
    setError('');
    try {
      await onReorderStages(reordered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reorder stages');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (st: PipelineStage) => {
    const count = leadCountForStage(st.id);
    if (count > 0) {
      setError(
        `Cannot delete "${st.name}" because it currently has ${count} lead(s). Move those leads to another stage first.`
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onDeleteStage(st.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete stage');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Manage Pipeline Stages
              </h2>
              <p className="text-xs text-slate-500">
                Add, rename, recolor, reorder, or remove stages
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New stage name (e.g., Loan Approved)"
              className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
            <select
              value={newColor}
              onChange={(e) => setNewColor(e.target.value as StageColor)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-amber-500 focus:outline-none"
            >
              {COLOR_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy || !newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add Stage
            </button>
          </form>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {stages.map((st, idx) => {
              const colorStyle = STAGE_COLOR_CLASSES[st.color] || STAGE_COLOR_CLASSES.slate;
              const count = leadCountForStage(st.id);
              const isEditing = editingId === st.id;

              return (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="min-w-[180px] flex-1 rounded-lg border border-amber-400 px-2.5 py-1.5 text-sm focus:outline-none"
                        autoFocus
                      />
                      <select
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value as StageColor)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm capitalize"
                      >
                        {COLOR_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveEdit(st.id)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-5 text-xs font-medium text-slate-400">
                          {idx + 1}.
                        </span>
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorStyle.dot}`}
                        />
                        <button
                          type="button"
                          onClick={() => startEdit(st)}
                          className="truncate text-left text-sm font-medium text-slate-800 hover:text-amber-700"
                          title="Click to rename"
                        >
                          {st.name}
                        </button>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {count} {count === 1 ? 'lead' : 'leads'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy || idx === 0}
                          onClick={() => moveStage(idx, -1)}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busy || idx === stages.length - 1}
                          onClick={() => moveStage(idx, 1)}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(st)}
                          className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy || stages.length <= 1}
                          onClick={() => handleDelete(st)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                          title="Delete stage"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
