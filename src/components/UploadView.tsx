import { useRef, useState } from "react";
import {
  FileImage,
  FileSpreadsheet,
  FileText,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { createBatch } from "../api";

interface UploadViewProps {
  onBatchCreated: (batchId: string) => void;
}

const PROMPT_TEMPLATES = [
  "Compare invoice totals, tax, and line items across these files and flag any discrepancies.",
  "Summarize key financial metrics, revenue/expense totals, and highlight top KPIs.",
  "Identify all risks, conflicting dates, missing data, and critical terms across documents.",
  "Answer: What are the key takeaways and actionable next steps from this document set?",
];

function getFileIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv")) {
    return <FileSpreadsheet size={18} color="#059669" />;
  }
  if (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".webp")
  ) {
    return <FileImage size={18} color="#7c3aed" />;
  }
  return <FileText size={18} color="#2563eb" />;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadView({ onBatchCreated }: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    setError(null);
    setFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const unique = arr.filter((f) => !existingKeys.has(`${f.name}-${f.size}`));
      return [...prev, ...unique];
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (files.length === 0) {
      setError("Please attach at least one document (PDF, Image, Excel/CSV, or TXT).");
      return;
    }
    if (!prompt.trim()) {
      setError("Please enter a prompt describing what you want analyzed and answered.");
      return;
    }

    try {
      setSubmitting(true);
      const created = await createBatch({ files, title, prompt });
      onBatchCreated(created.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="hero-header">
        <h1>Multi-Document Intelligence</h1>
        <p>
          Upload PDFs, images, Excel sheets, or text files with your question. BOIT runs a
          Zod-validated AI pipeline to extract key aspects, financial values, discrepancies, and
          highlighted KPIs.
        </p>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        {error && <div className="error-banner">{error}</div>}

        <div style={{ marginBottom: "1.15rem" }}>
          <label className="form-label" htmlFor="batch-title">
            Analysis Title <span className="muted">(optional)</span>
          </label>
          <input
            id="batch-title"
            className="input"
            placeholder="e.g., Q4 Vendor Invoice Reconciliation"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div style={{ marginBottom: "1.25rem" }}>
          <label className="form-label" htmlFor="user-prompt">
            What should BOIT answer? <span style={{ color: "var(--danger)" }}>*</span>
          </label>
          <textarea
            id="user-prompt"
            className="textarea"
            placeholder="Tell the AI what to look for — e.g., Compare totals across all invoices, extract tax & financial values, flag any data discrepancies, and highlight key KPIs."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="chip-row">
            {PROMPT_TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                className="template-chip"
                onClick={() => setPrompt(tpl)}
              >
                {tpl.slice(0, 62)}...
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: "1.25rem" }}>
          <label className="form-label">Upload Documents</label>
          <div
            className={`dropzone ${dragging ? "dragging" : ""}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            <UploadCloud size={34} color={dragging ? "#2563eb" : "#64748b"} />
            <h3>Drop files here or click to browse</h3>
            <p>Supports PDF, PNG/JPG/WEBP, XLSX/XLS/CSV, TXT/MD · Up to 20 files (20 MB each)</p>
            <input
              ref={inputRef}
              type="file"
              multiple
              hidden
              accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.txt,.md"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {files.length > 0 && (
            <div className="file-list">
              {files.map((file, idx) => (
                <div className="file-item" key={`${file.name}-${file.size}-${idx}`}>
                  <div className="file-meta">
                    {getFileIcon(file.name)}
                    <span className="file-name">{file.name}</span>
                    <span className="badge badge-slate">{formatSize(file.size)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: "0.3rem 0.55rem" }}
                    onClick={() => removeFile(idx)}
                    aria-label={`Remove ${file.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Sparkles size={16} />
            {submitting
              ? "Uploading & Starting Pipeline..."
              : `Run Intelligence Pipeline (${files.length} file${files.length === 1 ? "" : "s"})`}
          </button>
        </div>
      </form>
    </div>
  );
}
