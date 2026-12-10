'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';
import {
  buildActionQueueCsv,
  buildAuditSnapshotJson,
  buildHandoffMarkdown,
} from '@/lib/handoff-export';

interface HandoffExportModalProps {
  open: boolean;
  generatedAt: string;
  onClose: () => void;
}

function triggerDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function HandoffExportModal({
  open,
  generatedAt,
  onClose,
}: HandoffExportModalProps): React.ReactElement | null {
  const {
    activeScenarioName,
    stressedState,
    stressConfig,
    isStressActive,
    stressDelta,
    pipelineResult,
    latestBrief,
  } = useSimulation();
  const [copied, setCopied] = useState<boolean>(false);

  useDialogEscape(open, onClose);

  const payload = useMemo(
    () => ({
      generatedAt,
      scenarioName: activeScenarioName,
      state: stressedState,
      stressConfig,
      isStressActive,
      stressDelta,
      pipelineResult,
      brief: latestBrief,
    }),
    [
      generatedAt,
      activeScenarioName,
      stressedState,
      stressConfig,
      isStressActive,
      stressDelta,
      pipelineResult,
      latestBrief,
    ]
  );

  const markdown = useMemo(() => buildHandoffMarkdown(payload), [payload]);

  if (!open) {
    return null;
  }

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Clinical Shift Handoff"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4"
    >
      <div className="overlay-surface flex max-h-[88vh] w-full max-w-3xl flex-col rounded-[12px] border border-border-strong bg-surface">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
              Export Clinical Shift Handoff
            </h2>
            <p className="text-xs text-muted-foreground">
              Audit-ready Markdown, CSV action queue, JSON snapshot, or PDF print.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-md border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-elevated/50 px-5 py-3">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-md border border-signal/40 bg-signal/10 px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/20"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? 'Copied Markdown' : 'Copy Markdown'}
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                markdown,
                'medirelay-shift-handoff.md',
                'text/markdown;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-signal/50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .md Handoff
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                buildActionQueueCsv(payload),
                'medirelay-action-queue.csv',
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-signal/50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .csv Queue
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                buildAuditSnapshotJson(payload),
                'medirelay-audit-snapshot.json',
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-signal/50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .json Audit
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-healthy/50 hover:text-healthy"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <pre className="whitespace-pre-wrap rounded-md border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground">
            {markdown}
          </pre>
        </div>
      </div>
    </div>
  );
}
