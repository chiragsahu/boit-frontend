import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  getBatchDetail,
  getBatchReport,
  getExportUrl,
  retryBatch,
  subscribeBatchEvents,
} from "../api";
import type {
  BatchDetail,
  Citation,
  CollectiveReportResponse,
  KpiMetric,
} from "../types";

interface BatchReportViewProps {
  batchId: string;
  onBack: () => void;
}

function severityBadgeClass(severity: string): string {
  if (severity === "CRITICAL" || severity === "HIGH") return "badge-red";
  if (severity === "MEDIUM") return "badge-amber";
  return "badge-green";
}

function KpiCard({
  kpi,
  onSelect,
}: {
  kpi: KpiMetric;
  onSelect: (title: string, citations: Citation[], note?: string | null) => void;
}) {
  return (
    <div
      className={`kpi-card ${kpi.isHighlighted ? "highlighted" : ""}`}
      onClick={() => onSelect(kpi.label, kpi.citations, kpi.rationale)}
    >
      <div className="kpi-label">
        <span>{kpi.label}</span>
        {kpi.isHighlighted && (
          <span className="badge badge-blue">
            <Star size={11} /> Key
          </span>
        )}
      </div>
      <div className="kpi-value">{kpi.valueDisplay}</div>
      <div className="kpi-foot">
        <span className="badge badge-slate">
          {kpi.sourceType === "DETERMINISTIC" ? "Exact" : "AI"} · {kpi.category}
        </span>
        {kpi.trend === "UP" && <TrendingUp size={15} color="#059669" />}
        {kpi.trend === "DOWN" && <TrendingDown size={15} color="#dc2626" />}
      </div>
    </div>
  );
}

export function BatchReportView({ batchId, onBack }: BatchReportViewProps) {
  const [detail, setDetail] = useState<BatchDetail | null>(null);
  const [report, setReport] = useState<CollectiveReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "financial" | "discrepancies" | "docs">(
    "overview",
  );
  const [streamConnected, setStreamConnected] = useState(false);
  const [activeStage, setActiveStage] = useState<string>("QUEUED");
  const [fileStages, setFileStages] = useState<
    Record<string, { stage: string; status: string; message?: string }>
  >({});
  const [streamLog, setStreamLog] = useState<
    Array<{ ts: string; label: string; tone: "info" | "ok" | "err" }>
  >([]);
  const [drawer, setDrawer] = useState<{
    title: string;
    note?: string | null;
    citations: Citation[];
  } | null>(null);

  const pushLog = (label: string, tone: "info" | "ok" | "err" = "info") => {
    const ts = new Date().toLocaleTimeString("en-US", { hour12: false });
    setStreamLog((prev) => [...prev.slice(-39), { ts, label, tone }]);
  };

  const loadData = async () => {
    try {
      const b = await getBatchDetail(batchId);
      setDetail(b);
      if (b.status === "COMPLETED" || b.status === "PARTIAL") {
        const r = await getBatchReport(batchId);
        setReport(r);
      }
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    setReport(null);
    setStreamLog([]);
    setFileStages({});
    setActiveStage("QUEUED");
    void loadData();

    setStreamConnected(true);
    const unsubscribe = subscribeBatchEvents(
      batchId,
      (ev) => {
        const p = ev.payload;
        if (ev.type === "batch_status") {
          const st = String(p.status ?? "PROCESSING");
          setActiveStage(st);
          if (st === "COMPLETED" || st === "PARTIAL" || st === "FAILED") {
            setStreamConnected(false);
          }
          pushLog(`Batch status: ${st}`, st === "FAILED" ? "err" : "info");
        } else if (ev.type === "stage_update") {
          const stage = String(p.stage ?? "");
          const status = String(p.status ?? "");
          const docId = p.documentId ? String(p.documentId) : null;
          const fileName = p.fileName ? String(p.fileName) : "";
          const msg = p.message
            ? String(p.message)
            : `${fileName ? `${fileName} — ` : ""}${stage}: ${status}`;

          if (docId) {
            setFileStages((prev) => ({
              ...prev,
              [docId]: { stage, status, message: msg },
            }));
          } else if (stage) {
            setActiveStage(status === "RUNNING" ? stage : `${stage}_${status}`);
          }
          pushLog(msg, status === "FAILED" ? "err" : status === "COMPLETED" ? "ok" : "info");
        } else if (ev.type === "document_update") {
          const docId = String(p.documentId ?? "");
          const docStatus = String(p.status ?? "UPLOADED") as
            | "UPLOADED"
            | "PARSED"
            | "ANALYZED"
            | "FAILED";
          setDetail((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              processedFiles:
                typeof p.processedFiles === "number" ? p.processedFiles : prev.processedFiles,
              documents: prev.documents.map((d) =>
                d.id === docId
                  ? {
                      ...d,
                      status: docStatus,
                      errorMessage: p.errorMessage ? String(p.errorMessage) : d.errorMessage,
                      confidenceScore:
                        typeof p.confidenceScore === "number"
                          ? p.confidenceScore
                          : d.confidenceScore,
                      validationAttempts:
                        typeof p.validationAttempts === "number"
                          ? p.validationAttempts
                          : d.validationAttempts,
                      financialCount:
                        typeof p.financialCount === "number"
                          ? p.financialCount
                          : d.financialCount,
                    }
                  : d,
              ),
            };
          });
          if (p.message) {
            pushLog(String(p.message), docStatus === "FAILED" ? "err" : "ok");
          }
        } else if (ev.type === "completed" || ev.type === "failed") {
          setStreamConnected(false);
          pushLog(
            ev.type === "completed"
              ? "Pipeline completed — loading collective report..."
              : `Pipeline failed: ${String(p.errorMessage ?? "Unknown error")}`,
            ev.type === "completed" ? "ok" : "err",
          );
          void loadData();
        }
      },
      () => {
        setStreamConnected(false);
      },
    );

    // Safety polling fallback so KPI cards always appear even if SSE drops or buffers
    const pollInterval = window.setInterval(async () => {
      try {
        const b = await getBatchDetail(batchId);
        setDetail(b);
        if (b.status === "COMPLETED" || b.status === "PARTIAL") {
          const r = await getBatchReport(batchId);
          setReport(r);
          setStreamConnected(false);
          window.clearInterval(pollInterval);
        } else if (b.status === "FAILED") {
          setStreamConnected(false);
          window.clearInterval(pollInterval);
        }
      } catch {
        // ignore transient poll error
      }
    }, 3000);

    return () => {
      unsubscribe();
      window.clearInterval(pollInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  const handleRetry = async () => {
    setLoading(true);
    await retryBatch(batchId);
    void loadData();
  };

  if (loading && !detail) {
    return (
      <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
        <Loader2 size={28} className="spin" />
        <p className="muted">Loading analysis...</p>
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="card">
        <div className="error-banner">{error}</div>
        <button className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Back
        </button>
      </div>
    );
  }

  const isRunning = detail?.status === "QUEUED" || detail?.status === "PROCESSING";
  const highlightedKpis = report?.kpis.filter((k) => k.isHighlighted) ?? [];
  const secondaryKpis = report?.kpis.filter((k) => !k.isHighlighted) ?? [];

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem",
          marginBottom: "1.1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.35rem" }}>{detail?.title}</h1>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginTop: "0.2rem" }}>
              <span
                className={`badge ${
                  detail?.status === "COMPLETED"
                    ? "badge-green"
                    : detail?.status === "FAILED"
                      ? "badge-red"
                      : detail?.status === "PARTIAL"
                        ? "badge-amber"
                        : "badge-blue"
                }`}
              >
                {detail?.status}
              </span>
              {report && (
                <span className={`badge ${severityBadgeClass(report.overallRiskLevel)}`}>
                  Risk: {report.overallRiskLevel}
                </span>
              )}
              {report && (
                <span className="badge badge-slate">
                  Health: {Math.round(report.overallHealthScore)}/100
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
          {report && (
            <>
              <a className="btn btn-secondary" href={getExportUrl(batchId, "json")} download>
                <Download size={14} /> JSON
              </a>
              <a className="btn btn-secondary" href={getExportUrl(batchId, "md")} download>
                <Download size={14} /> MD
              </a>
              <a className="btn btn-secondary" href={getExportUrl(batchId, "csv")} download>
                <Download size={14} /> CSV KPIs
              </a>
            </>
          )}
          <button className="btn btn-secondary" onClick={handleRetry}>
            <RefreshCw size={14} /> Re-run
          </button>
        </div>
      </div>

      {/* Live Pipeline Progress */}
      {(isRunning || detail?.status === "FAILED") && detail && (
        <div className="card" style={{ marginBottom: "1.25rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.5rem",
            }}
          >
            <h2 className="section-title" style={{ marginBottom: 0 }}>
              {isRunning ? (
                <Loader2 size={18} color="#2563eb" className="spin" />
              ) : (
                <ShieldAlert size={18} color="#dc2626" />
              )}
              Pipeline Stream ({detail.processedFiles}/{detail.totalFiles} docs processed)
            </h2>
            <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
              <span className="badge badge-slate">Stage: {activeStage}</span>
              <span className={`badge ${streamConnected ? "badge-green" : "badge-slate"}`}>
                {streamConnected ? "LIVE STREAM" : "CLOSED"}
              </span>
            </div>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(
                    ((detail.processedFiles || 0) / Math.max(1, detail.totalFiles)) * 100,
                  ),
                )}%`,
              }}
            />
          </div>

          {detail.errorMessage && <div className="error-banner">{detail.errorMessage}</div>}
          <div className="list-stack">
            {detail.documents.map((doc) => {
              const liveStep = fileStages[doc.id];
              return (
                <div className="stage-row" key={doc.id}>
                  {doc.status === "ANALYZED" ? (
                    <CheckCircle2 size={18} color="#059669" />
                  ) : doc.status === "FAILED" ? (
                    <AlertTriangle size={18} color="#dc2626" />
                  ) : liveStep?.status === "RUNNING" ? (
                    <Loader2 size={18} color="#2563eb" className="spin" />
                  ) : (
                    <Clock size={18} color="#64748b" />
                  )}
                  <div style={{ flex: 1 }}>
                    <strong>{doc.originalName}</strong>{" "}
                    <span className="badge badge-slate">{doc.docType}</span>
                    {liveStep && (
                      <span className="badge badge-blue" style={{ marginLeft: "0.35rem" }}>
                        {liveStep.stage}: {liveStep.status}
                      </span>
                    )}
                    {liveStep?.message && !doc.errorMessage && (
                      <div className="muted" style={{ fontSize: "0.78rem", marginTop: "0.15rem" }}>
                        {liveStep.message}
                      </div>
                    )}
                    {doc.errorMessage && (
                      <div style={{ fontSize: "0.78rem", color: "var(--danger)", marginTop: "0.15rem" }}>
                        {doc.errorMessage}
                      </div>
                    )}
                  </div>
                  <span
                    className={`badge ${
                      doc.status === "ANALYZED"
                        ? "badge-green"
                        : doc.status === "FAILED"
                          ? "badge-red"
                          : "badge-blue"
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
              );
            })}
          </div>

          {streamLog.length > 0 && (
            <div className="stream-log" aria-live="polite">
              {streamLog.map((entry, idx) => (
                <div className="stream-log-row" key={idx}>
                  <span className="stream-log-ts">[{entry.ts}]</span>
                  <span
                    style={{
                      color:
                        entry.tone === "err"
                          ? "#fca5a5"
                          : entry.tone === "ok"
                            ? "#6ee7b7"
                            : "#e2e8f0",
                    }}
                  >
                    {entry.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {report && (
        <>
          {/* Direct Answer Banner */}
          <div className="card answer-card">
            <div className="prompt-echo">Prompt: “{report.userPrompt}”</div>
            <h2>
              <Sparkles size={18} color="#60a5fa" /> Direct Answer
            </h2>
            <p>{report.directAnswer}</p>
          </div>

          {/* Highlighted Key KPIs */}
          <div style={{ marginBottom: "0.55rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <Star size={16} color="#2563eb" />
            <strong style={{ fontSize: "0.92rem" }}>Highlighted Key KPIs</strong>
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              (click any KPI for source citations)
            </span>
          </div>
          <div className="kpi-grid">
            {highlightedKpis.map((kpi) => (
              <KpiCard
                key={kpi.id}
                kpi={kpi}
                onSelect={(title, citations, note) => setDrawer({ title, citations, note })}
              />
            ))}
          </div>

          {secondaryKpis.length > 0 && (
            <div className="kpi-grid" style={{ marginTop: "-0.35rem" }}>
              {secondaryKpis.map((kpi) => (
                <KpiCard
                  key={kpi.id}
                  kpi={kpi}
                  onSelect={(title, citations, note) => setDrawer({ title, citations, note })}
                />
              ))}
            </div>
          )}

          {/* Section Tabs */}
          <div className="tabs">
            <button
              className={`tab-btn ${activeTab === "overview" ? "active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              Key Aspects & Summary
            </button>
            <button
              className={`tab-btn ${activeTab === "financial" ? "active" : ""}`}
              onClick={() => setActiveTab("financial")}
            >
              Financial Values ({report.financialSummary.notableValues.length})
            </button>
            <button
              className={`tab-btn ${activeTab === "discrepancies" ? "active" : ""}`}
              onClick={() => setActiveTab("discrepancies")}
            >
              Discrepancies ({report.contradictions.length})
            </button>
            <button
              className={`tab-btn ${activeTab === "docs" ? "active" : ""}`}
              onClick={() => setActiveTab("docs")}
            >
              Documents ({detail?.documents.length ?? 0})
            </button>
          </div>

          {activeTab === "overview" && (
            <div className="two-col">
              <div className="card">
                <h2 className="section-title">
                  <Sparkles size={17} color="#2563eb" /> Key Aspects
                </h2>
                <div className="list-stack">
                  {report.keyAspects.map((item, idx) => (
                    <div className="subcard" key={idx}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                          marginBottom: "0.3rem",
                        }}
                      >
                        <strong>{item.aspect}</strong>
                        <span className={`badge ${severityBadgeClass(item.importance)}`}>
                          {item.importance}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: "0.87rem", color: "#334155" }}>
                        {item.detail}
                      </p>
                      <button
                        type="button"
                        className="template-chip"
                        style={{ marginTop: "0.5rem" }}
                        onClick={() =>
                          setDrawer({ title: item.aspect, citations: item.citations })
                        }
                      >
                        {item.citations.length} citation(s)
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="list-stack">
                <div className="card">
                  <h2 className="section-title">Executive Summary</h2>
                  <p style={{ margin: 0, fontSize: "0.92rem", color: "#334155" }}>
                    {report.executiveSummary}
                  </p>
                </div>

                {report.recommendations.length > 0 && (
                  <div className="card">
                    <h2 className="section-title">Recommendations</h2>
                    <div className="list-stack">
                      {report.recommendations.map((rec, idx) => (
                        <div className="subcard" key={idx}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                            <strong>{rec.title}</strong>
                            <span className={`badge ${severityBadgeClass(rec.priority)}`}>
                              {rec.priority}
                            </span>
                          </div>
                          <p style={{ margin: "0.35rem 0 0", fontSize: "0.85rem" }} className="muted">
                            {rec.rationale}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {report.dataGaps.length > 0 && (
                  <div className="card">
                    <h2 className="section-title">Data Gaps</h2>
                    <ul style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.88rem" }}>
                      {report.dataGaps.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "financial" && (
            <div className="card">
              <h2 className="section-title">
                <DollarSign size={18} color="#059669" /> Financial Values
              </h2>
              {!report.financialSummary.hasFinancialData ? (
                <p className="muted">No explicit financial values were detected in this batch.</p>
              ) : (
                <>
                  {report.financialSummary.overview && (
                    <p style={{ marginTop: 0, fontSize: "0.92rem", color: "#334155" }}>
                      {report.financialSummary.overview}
                    </p>
                  )}
                  <div className="kpi-grid">
                    {report.financialSummary.currencyTotals.map((t) => (
                      <div className="kpi-card highlighted" key={t.currency}>
                        <div className="kpi-label">{t.totalLabel}</div>
                        <div className="kpi-value">{t.valueDisplay}</div>
                      </div>
                    ))}
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Label</th>
                          <th>Amount</th>
                          <th>Category</th>
                          <th>Period</th>
                          <th>Locator</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.financialSummary.notableValues.map((fv, idx) => (
                          <tr key={idx}>
                            <td>{fv.label}</td>
                            <td>
                              <strong>{fv.valueDisplay}</strong>
                            </td>
                            <td>
                              <span className="badge badge-green">{fv.category}</span>
                            </td>
                            <td>{fv.period ?? "—"}</td>
                            <td className="muted">{fv.locator}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "discrepancies" && (
            <div className="card">
              <h2 className="section-title">
                <AlertTriangle size={18} color="#dc2626" /> Discrepancies & Conflicts
              </h2>
              {report.contradictions.length === 0 ? (
                <div className="subcard" style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                  <CheckCircle2 size={18} color="#059669" />
                  <span>No data discrepancies or cross-document conflicts detected.</span>
                </div>
              ) : (
                <div className="list-stack">
                  {report.contradictions.map((c, idx) => (
                    <div className="subcard discrepancy-card" key={idx}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: "0.5rem",
                          marginBottom: "0.35rem",
                        }}
                      >
                        <strong>{c.topic}</strong>
                        <div style={{ display: "flex", gap: "0.35rem" }}>
                          <span className="badge badge-slate">{c.type}</span>
                          <span className={`badge ${severityBadgeClass(c.severity)}`}>
                            {c.severity}
                          </span>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: "0.88rem" }}>{c.description}</p>
                      {(c.expectedValue || c.actualValue) && (
                        <div className="discrepancy-values">
                          {c.expectedValue && (
                            <span className="badge badge-amber">Expected: {c.expectedValue}</span>
                          )}
                          {c.actualValue && (
                            <span className="badge badge-red">Actual: {c.actualValue}</span>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        className="template-chip"
                        style={{ marginTop: "0.55rem" }}
                        onClick={() =>
                          setDrawer({
                            title: c.topic,
                            note: c.description,
                            citations: c.citations,
                          })
                        }
                      >
                        View {c.citations.length} source citation(s)
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "docs" && detail && (
            <div className="card">
              <h2 className="section-title">
                <FileText size={18} color="#2563eb" /> Uploaded Documents
              </h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Type</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th>Financials</th>
                      <th>Confidence</th>
                      <th>Zod Attempts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.documents.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <strong>{doc.originalName}</strong>
                          {doc.isDuplicate && (
                            <span className="badge badge-amber" style={{ marginLeft: "0.4rem" }}>
                              Duplicate
                            </span>
                          )}
                          {doc.summary && (
                            <div className="muted" style={{ fontSize: "0.78rem", marginTop: "0.2rem" }}>
                              {doc.summary.slice(0, 140)}...
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="badge badge-slate">{doc.docType}</span>
                        </td>
                        <td>{doc.documentCategory ?? "—"}</td>
                        <td>
                          <span
                            className={`badge ${
                              doc.status === "ANALYZED"
                                ? "badge-green"
                                : doc.status === "FAILED"
                                  ? "badge-red"
                                  : "badge-blue"
                            }`}
                          >
                            {doc.status}
                          </span>
                        </td>
                        <td>{doc.financialCount}</td>
                        <td>
                          {doc.confidenceScore !== null
                            ? `${Math.round(doc.confidenceScore * 100)}%`
                            : "—"}
                        </td>
                        <td>{doc.validationAttempts ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Source Citations Drawer */}
      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Source Citations</h2>
              <button
                className="btn btn-secondary"
                style={{ padding: "0.3rem 0.5rem" }}
                onClick={() => setDrawer(null)}
              >
                <X size={16} />
              </button>
            </div>
            <h3 style={{ margin: "0 0 0.4rem", fontSize: "0.98rem" }}>{drawer.title}</h3>
            {drawer.note && (
              <p className="muted" style={{ fontSize: "0.87rem", marginTop: 0 }}>
                {drawer.note}
              </p>
            )}
            <div className="list-stack" style={{ marginTop: "1rem" }}>
              {drawer.citations.map((c, idx) => (
                <div className="subcard" key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                    <strong style={{ fontSize: "0.88rem" }}>{c.fileName}</strong>
                    <span className="badge badge-blue">{c.locator}</span>
                  </div>
                  {c.excerpt && (
                    <p style={{ margin: "0.4rem 0 0", fontSize: "0.82rem" }} className="muted">
                      “{c.excerpt}”
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
