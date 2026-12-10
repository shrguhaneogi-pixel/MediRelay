'use client';

import { useState } from 'react';
import { Save, X } from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';

interface SaveScenarioModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (slug: string) => void;
}

export function SaveScenarioModal({
  open,
  onClose,
  onSaved,
}: SaveScenarioModalProps): React.ReactElement | null {
  const { activeScenarioName, saveScenario } = useSimulation();
  const [title, setTitle] = useState<string>(`${activeScenarioName} Snapshot`);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useDialogEscape(open, onClose);

  if (!open) {
    return null;
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await saveScenario(
        title.trim() || `${activeScenarioName} Snapshot`
      );
      onSaved?.(created.slug);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save scenario'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Save Scenario Snapshot"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4"
    >
      <div className="overlay-surface w-full max-w-md rounded-[12px] border border-border-strong bg-surface">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Save className="h-4 w-4 text-signal" aria-hidden="true" />
            <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
              Save Scenario Snapshot
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save scenario modal"
            className="rounded-md border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="save-scenario-title"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Snapshot Title
            </label>
            <input
              id="save-scenario-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground"
              required
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-critical">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-md border border-signal/40 bg-signal/10 px-4 py-1.5 text-xs font-medium text-signal hover:bg-signal/20 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Snapshot'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
