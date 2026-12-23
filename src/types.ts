export interface Citation {
  documentId: string;
  fileName: string;
  locator: string;
  excerpt?: string;
}

export interface FinancialValue {
  label: string;
  amount: number;
  currency: string | null;
  valueDisplay: string;
  category: "REVENUE" | "EXPENSE" | "TAX" | "TOTAL" | "BALANCE" | "FEE" | "OTHER";
  period: string | null;
  locator: string;
}

export interface KeyAspect {
  aspect: string;
  detail: string;
  importance: "HIGH" | "MEDIUM" | "LOW";
  citations: Citation[];
}

export interface Discrepancy {
  topic: string;
  description: string;
  type:
    | "FINANCIAL_MISMATCH"
    | "DATE_CONFLICT"
    | "METRIC_CONFLICT"
    | "MISSING_DATA"
    | "POLICY_CONFLICT"
    | "OTHER";
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  expectedValue: string | null;
  actualValue: string | null;
  citations: Citation[];
}

export interface KpiMetric {
  id: string;
  key: string;
  label: string;
  valueNumeric: number | null;
  valueDisplay: string;
  unit: string | null;
  category: string;
  trend: "UP" | "DOWN" | "FLAT" | "NA";
  isHighlighted: boolean;
  sourceType: "DETERMINISTIC" | "AI_DERIVED";
  rationale: string | null;
  citations: Citation[];
}

export interface BatchSummaryItem {
  id: string;
  title: string;
  userPrompt: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | "PARTIAL";
  totalFiles: number;
  processedFiles: number;
  docTypes: string[];
  discrepancyCount: number;
  overallHealthScore: number | null;
  overallRiskLevel: string | null;
  highlightedKpis: Array<{
    key: string;
    label: string;
    valueDisplay: string;
    category: string;
    trend: string;
  }>;
  createdAt: string;
  completedAt: string | null;
}

export interface BatchDocumentItem {
  id: string;
  originalName: string;
  docType: "PDF" | "IMAGE" | "EXCEL" | "TEXT";
  sizeBytes: number;
  isDuplicate: boolean;
  status: "UPLOADED" | "PARSED" | "ANALYZED" | "FAILED";
  errorMessage: string | null;
  summary: string | null;
  documentCategory: string | null;
  confidenceScore: number | null;
  financialCount: number;
  discrepancyCount: number;
  validationAttempts: number | null;
  modelUsed: string | null;
}

export interface PipelineStageRun {
  id: string;
  documentId: string | null;
  stage: "INGEST" | "EXTRACT" | "SYNTHESIZE" | "KPI_COMPUTE";
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  validationAttempts: number;
  tokensUsed: number;
  errorMessage: string | null;
}

export interface BatchDetail {
  id: string;
  title: string;
  userPrompt: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | "PARTIAL";
  totalFiles: number;
  processedFiles: number;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  documents: BatchDocumentItem[];
  stageRuns: PipelineStageRun[];
}

export interface CollectiveReportResponse {
  batchId: string;
  title: string;
  userPrompt: string;
  status: string;
  overallHealthScore: number;
  overallRiskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  directAnswer: string;
  executiveSummary: string;
  keyAspects: KeyAspect[];
  financialSummary: {
    hasFinancialData: boolean;
    overview: string | null;
    currencyTotals: Array<{
      currency: string;
      totalLabel: string;
      amount: number;
      valueDisplay: string;
    }>;
    notableValues: FinancialValue[];
  };
  crossDocThemes: Array<{
    theme: string;
    summary: string;
    citations: Citation[];
  }>;
  contradictions: Discrepancy[];
  dataGaps: string[];
  recommendations: Array<{
    title: string;
    priority: "LOW" | "MEDIUM" | "HIGH";
    rationale: string;
    citations: Citation[];
  }>;
  modelUsed: string;
  tokensUsed: number;
  createdAt: string;
  kpis: KpiMetric[];
}

export interface HealthInfo {
  status: string;
  database: string;
  aiProvider: string;
  model: string;
}
