import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CATEGORY_COLORS, LIMITS, type Category, type CategoryColorKey } from '../types/media';

interface CategoryModalProps {
  existingCategory: Category | null;
  onClose: () => void;
  onSave: (data: { name: string; description: string; colorKey: CategoryColorKey }) => Promise<void>;
  onDelete?: (categoryId: string) => Promise<void>;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  existingCategory,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState(existingCategory?.name ?? '');
  const [description, setDescription] = useState(existingCategory?.description ?? '');
  const [colorKey, setColorKey] = useState<CategoryColorKey>(existingCategory?.colorKey ?? 'blue');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a collection name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ name: trimmed, description: description.trim(), colorKey });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save collection.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingCategory || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(existingCategory.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete collection.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border ks-border ks-surface p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {existingCategory ? 'Edit Collection' : 'New Collection'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Collection Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={LIMITS.CATEGORY_NAME_MAX}
              placeholder="e.g. Weekend Binge, Peak Fiction, Co-op Games"
              autoFocus
              className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Description <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={LIMITS.CATEGORY_DESC_MAX}
              placeholder="Short note about what goes on this shelf"
              className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Shelf Accent
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setColorKey(c.key)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    colorKey === c.key
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/10 text-slate-900 dark:text-slate-100'
                      : 'border-[#e2e5eb] dark:border-[#262f3d] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#1c222d]'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${c.dot}`} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex items-center justify-between gap-3 pt-2">
            {existingCategory && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium rounded-lg ks-accent-bg disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : existingCategory ? 'Save Changes' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
