'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileUp,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  useSimulation,
  type DatasetSnapshotInput,
} from '@/context/simulation-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';
import {
  parseFacilityCsv,
  parseFacilityJson,
  type FacilityInventory,
  type IngestionRowError,
} from '@/lib/ingestion';

const SAMPLE_SURGE_CSV = [
  'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired',
  'FAC-A,"Metro General Trauma Hub",180,45,6,18,true',
  'FAC-B,"Central Cold-Chain Depot",1450,30,5,52,true',
  'FAC-C,"Coastal District Hospital",65,38,9,24,true',
  'FAC-D,"Highland Rural Clinic",40,22,12,35,false',
  'FAC-E,"Regional Reserve Warehouse",920,18,4,68,false',
].join('\n');

function downloadSampleCsv(): void {
  const blob = new Blob([SAMPLE_SURGE_CSV], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'medirelay-sample-surge-5-facilities.csv';
  link.click();
  URL.revokeObjectURL(url);
}

interface DatasetUploadModalProps {
  open: boolean;
  onClose: () => void;
}

export function DatasetUploadModal({
  open,
  onClose,
}: DatasetUploadModalProps): React.ReactElement | null {
  const { loadDataset } = useSimulation();
  const [datasetName, setDatasetName] = useState<string>('Custom Regional Feed');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [rawContent, setRawContent] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [serverErrors, setServerErrors] = useState<IngestionRowError[]>([]);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useDialogEscape(open, onClose);

  const previewRows = useMemo<FacilityInventory[]>(() => {
    if (!rawContent.trim()) {
      return [];
    }
    const parsed =
      format === 'csv'
        ? parseFacilityCsv(rawContent)
        : parseFacilityJson(rawContent);
    return parsed.ok ? parsed.data.slice(0, 5) : [];
  }, [rawContent, format]);

  if (!open) {
    return null;
  }

  async function handleFileSelect(file: File): Promise<void> {
    const text = await file.text();
    const detectedFormat = file.name.toLowerCase().endsWith('.json')
      ? 'json'
      : 'csv';
    setFormat(detectedFormat);
    setDatasetName(file.name.replace(/\.(csv|json)$/i, '') || 'Uploaded Dataset');
    setRawContent(text);
    setServerErrors([]);
    setGeneralError(null);
    setSuccessMessage(null);
  }

  function handleLoadSampleSurge(): void {
    const parsed = parseFacilityCsv(SAMPLE_SURGE_CSV);
    if (!parsed.ok) {
      setServerErrors(parsed.errors);
      setGeneralError('Failed to parse built-in sample surge dataset');
      return;
    }
    loadDataset({
      id: 'sample-surge-dataset',
      name: 'Regional Surge Sample (5 Facilities)',
      payload: parsed.data,
    });
    setServerErrors([]);
    setGeneralError(null);
    onClose();
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSubmitting(true);
    setServerErrors([]);
    setGeneralError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch('/api/datasets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: datasetName.trim() || 'Uploaded Dataset',
          format,
          raw: rawContent,
        }),
      });

      const body = (await response.json()) as {
        dataset?: DatasetSnapshotInput;
        errors?: IngestionRowError[];
        error?: string;
      };

      if (response.status === 422 && body.errors) {
        setServerErrors(body.errors);
        setGeneralError(body.error ?? 'Dataset validation failed');
        return;
      }

      if (!response.ok || !body.dataset) {
        setGeneralError(body.error ?? `Upload failed (${response.status})`);
        return;
      }

      loadDataset(body.dataset);
      setSuccessMessage(
        `Loaded "${body.dataset.name}" (${body.dataset.payload.length} facilities) into workspace.`
      );
      onClose();
    } catch (err) {
      setGeneralError(
        err instanceof Error ? err.message : 'Unable to upload dataset'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upload Facility Inventory Dataset"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4"
    >
      <div className="overlay-surface flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[12px] border border-border-strong bg-surface">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileUp className="h-4 w-4 text-signal" aria-hidden="true" />
            <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
              Upload Facility Inventory Dataset
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dataset upload modal"
            className="rounded-md border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 space-y-4 overflow-y-auto p-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-signal/30 bg-signal/5 px-3 py-2.5">
              <div>
                <p className="text-xs font-medium text-foreground">
                  Evaluator Quick-Start
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Test custom ingestion immediately with a 5-facility surge dataset.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-signal/50 hover:text-signal"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download Sample CSV
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleSurge}
                  className="inline-flex items-center gap-1.5 rounded-md border border-signal/40 bg-signal/10 px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/20"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Load Sample Surge Dataset
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="dataset-name-input"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Dataset Name
              </label>
              <input
                id="dataset-name-input"
                type="text"
                value={datasetName}
                onChange={(e) => setDatasetName(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                required
              />
            </div>
            <div>
              <label
                htmlFor="dataset-format-select"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Format
              </label>
              <select
                id="dataset-format-select"
                value={format}
                onChange={(e) => setFormat(e.target.value as 'csv' | 'json')}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground"
              >
                <option value="csv">CSV (RFC-4180)</option>
                <option value="json">JSON Array</option>
              </select>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files[0];
              if (file) {
                void handleFileSelect(file);
              }
            }}
            className={`flex flex-col items-center justify-center rounded-md border border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-signal bg-signal/10'
                : 'border-border bg-background'
            }`}
          >
            <Upload
              className="mb-2 h-5 w-5 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-xs text-foreground">
              Drag and drop a <code>.csv</code> or <code>.json</code> file here, or
            </p>
            <label className="mt-2 cursor-pointer rounded-md border border-signal/40 bg-signal/10 px-3 py-1 text-xs font-medium text-signal hover:bg-signal/20">
              Choose File
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleFileSelect(file);
                  }
                }}
              />
            </label>
          </div>

          <div>
            <label
              htmlFor="dataset-raw-textarea"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Raw Payload (CSV or JSON)
            </label>
            <textarea
              id="dataset-raw-textarea"
              rows={5}
              value={rawContent}
              onChange={(e) => {
                setRawContent(e.target.value);
                setServerErrors([]);
                setGeneralError(null);
              }}
              placeholder="facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired"
              className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs text-foreground"
            />
          </div>

          {previewRows.length > 0 ? (
            <div className="rounded-md border border-border bg-background p-3">
              <p className="mb-2 text-xs font-medium text-healthy">
                Live Preview ({previewRows.length} shown)
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-1 pr-3">Facility</th>
                      <th scope="col" className="py-1 pr-3">Name</th>
                      <th scope="col" className="py-1 pr-3">Stock</th>
                      <th scope="col" className="py-1 pr-3">Demand/d</th>
                      <th scope="col" className="py-1 pr-3">Lead (d)</th>
                      <th scope="col" className="py-1 pr-3">Expiry (d)</th>
                      <th scope="col" className="py-1">Cold Chain</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r, idx) => (
                      <tr key={`${r.facilityId}-${idx}`} className="border-b border-border/50">
                        <td className="py-1 pr-3 text-signal">{r.facilityId}</td>
                        <td className="py-1 pr-3">{r.name}</td>
                        <td className="py-1 pr-3">{r.currentStock}</td>
                        <td className="py-1 pr-3">{r.dailyDemand}</td>
                        <td className="py-1 pr-3">{r.leadTimeDays}</td>
                        <td className="py-1 pr-3">{r.expiryDays}</td>
                        <td className="py-1">{r.coldChainRequired ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {generalError ? (
            <div
              role="alert"
              className="rounded-md border border-critical/40 bg-critical/10 p-3 text-xs text-critical"
            >
              <div className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span>{generalError}</span>
              </div>
              {serverErrors.length > 0 ? (
                <table className="mt-2 w-full text-left font-mono text-[11px]">
                  <thead className="border-b border-critical/30">
                    <tr>
                      <th scope="col" className="py-1 pr-3">Row</th>
                      <th scope="col" className="py-1 pr-3">Field</th>
                      <th scope="col" className="py-1">Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {serverErrors.map((err, idx) => (
                      <tr key={idx} className="border-b border-critical/20">
                        <td className="py-1 pr-3">{err.row}</td>
                        <td className="py-1 pr-3">{err.field}</td>
                        <td className="py-1">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          ) : null}

          {successMessage ? (
            <div className="flex items-center gap-2 rounded-md border border-healthy/40 bg-healthy/10 p-3 text-xs text-healthy">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !rawContent.trim()}
              className="rounded-md border border-signal/40 bg-signal/10 px-4 py-1.5 text-xs font-medium text-signal hover:bg-signal/20 disabled:opacity-50"
            >
              {submitting ? 'Ingesting...' : 'Ingest & Recalculate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
