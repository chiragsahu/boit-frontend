import { useEffect, useState } from "react";
import {
  BrainCircuit,
  FolderOpen,
  Plus,
  Trash2,
} from "lucide-react";
import { deleteBatch, getHealth, listBatches } from "./api";
import { BatchReportView } from "./components/BatchReportView";
import { UploadView } from "./components/UploadView";
import type { BatchSummaryItem, HealthInfo } from "./types";

type View =
  | { name: "upload" }
  | { name: "history" }
  | { name: "batch"; batchId: string };

export function App() {
  const [view, setView] = useState<View>({ name: "upload" });
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [batches, setBatches] = useState<BatchSummaryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    void getHealth().then(setHealth).catch(() => {});
  }, []);

  const refreshHistory = async () => {
    setLoadingHistory(true);
    try {
      const data = await listBatches();
      setBatches(data.items);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (view.name === "history") {
      void refreshHistory();
    }
  }, [view.name]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteBatch(id);
    void refreshHistory();
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand" onClick={() => setView({ name: "upload" })}>
          <div className="brand-icon">
            <BrainCircuit size={20} />
          </div>
          <span>BOIT Intelligence</span>
        </div>

        <nav className="nav-actions">
          <button
            className={`nav-btn ${view.name === "upload" ? "active" : ""}`}
            onClick={() => setView({ name: "upload" })}
          >
            <Plus size={15} /> New Analysis
          </button>
          <button
            className={`nav-btn ${view.name === "history" ? "active" : ""}`}
            onClick={() => setView({ name: "history" })}
          >
            <FolderOpen size={15} /> History
          </button>
          {health && (
            <span className="provider-pill" title={`Model: ${health.model}`}>
              AI: {health.aiProvider.toUpperCase()}
            </span>
          )}
        </nav>
      </header>

      <main className="container">
        {view.name === "upload" && (
          <UploadView onBatchCreated={(batchId) => setView({ name: "batch", batchId })} />
        )}

        {view.name === "history" && (
          <div>
            <div className="hero-header">
              <h1>Analysis History</h1>
              <p>Review previous multi-document runs, highlighted KPIs, and discrepancies.</p>
            </div>

            {loadingHistory ? (
              <div className="card">Loading batches...</div>
            ) : batches.length === 0 ? (
              <div className="card" style={{ textAlign: "center", padding: "2.5rem" }}>
                <p className="muted">No analyses yet. Upload your first batch of documents!</p>
                <button
                  className="btn btn-primary"
                  onClick={() => setView({ name: "upload" })}
                >
                  <Plus size={15} /> Start New Analysis
                </button>
              </div>
            ) : (
              <div className="batch-grid">
                {batches.map((b) => (
                  <div
                    className="card batch-card"
                    key={b.id}
                    onClick={() => setView({ name: "batch", batchId: b.id })}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "0.5rem",
                      }}
                    >
                      <strong style={{ fontSize: "0.98rem" }}>{b.title}</strong>
                      <button
                        className="btn btn-danger"
                        style={{ padding: "0.25rem 0.45rem" }}
                        onClick={(e) => handleDelete(e, b.id)}
                        aria-label="Delete batch"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p
                      className="muted"
                      style={{
                        fontSize: "0.82rem",
                        margin: "0.45rem 0 0.75rem",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {b.userPrompt}
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                      <span
                        className={`badge ${
                          b.status === "COMPLETED"
                            ? "badge-green"
                            : b.status === "FAILED"
                              ? "badge-red"
                              : b.status === "PARTIAL"
                                ? "badge-amber"
                                : "badge-blue"
                        }`}
                      >
                        {b.status}
                      </span>
                      <span className="badge badge-slate">{b.totalFiles} files</span>
                      {b.discrepancyCount > 0 && (
                        <span className="badge badge-red">
                          {b.discrepancyCount} discrepanc{b.discrepancyCount === 1 ? "y" : "ies"}
                        </span>
                      )}
                      {b.overallHealthScore !== null && (
                        <span className="badge badge-blue">
                          Score {Math.round(b.overallHealthScore)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {view.name === "batch" && (
          <BatchReportView
            batchId={view.batchId}
            onBack={() => setView({ name: "history" })}
          />
        )}
      </main>
    </div>
  );
}
