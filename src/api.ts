import type {
  BatchDetail,
  BatchSummaryItem,
  CollectiveReportResponse,
  HealthInfo,
} from "./types";

const API_BASE = "/api";

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: string };
      if (err.error) message = err.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function getHealth(): Promise<HealthInfo> {
  const res = await fetch(`${API_BASE}/health`);
  return handleJson<HealthInfo>(res);
}

export async function listBatches(): Promise<{ total: number; items: BatchSummaryItem[] }> {
  const res = await fetch(`${API_BASE}/batches?limit=30`);
  return handleJson<{ total: number; items: BatchSummaryItem[] }>(res);
}

export async function createBatch(params: {
  files: File[];
  prompt: string;
}): Promise<{ id: string; status: string }> {
  const form = new FormData();
  for (const file of params.files) {
    form.append("files", file);
  }
  if (params.prompt.trim()) form.append("prompt", params.prompt.trim());

  const res = await fetch(`${API_BASE}/batches`, {
    method: "POST",
    body: form,
  });
  return handleJson<{ id: string; status: string }>(res);
}

export async function getBatchDetail(batchId: string): Promise<BatchDetail> {
  const res = await fetch(`${API_BASE}/batches/${encodeURIComponent(batchId)}`);
  return handleJson<BatchDetail>(res);
}

export async function getBatchReport(batchId: string): Promise<CollectiveReportResponse> {
  const res = await fetch(`${API_BASE}/batches/${encodeURIComponent(batchId)}/report`);
  return handleJson<CollectiveReportResponse>(res);
}

export async function retryBatch(batchId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/batches/${encodeURIComponent(batchId)}/retry`, {
    method: "POST",
  });
  await handleJson(res);
}

export async function deleteBatch(batchId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/batches/${encodeURIComponent(batchId)}`, {
    method: "DELETE",
  });
  await handleJson(res);
}

export function getExportUrl(batchId: string, format: "json" | "md" | "csv"): string {
  return `${API_BASE}/batches/${encodeURIComponent(batchId)}/export?format=${format}`;
}

export interface StreamEvent {
  batchId: string;
  type: "batch_status" | "stage_update" | "document_update" | "completed" | "failed";
  payload: Record<string, unknown>;
  timestamp: string;
}

export function subscribeBatchEvents(
  batchId: string,
  onEvent: (event: StreamEvent) => void,
  onError?: () => void,
): () => void {
  const source = new EventSource(`${API_BASE}/batches/${encodeURIComponent(batchId)}/events`);
  source.onmessage = (e) => {
    try {
      const parsed = JSON.parse(e.data) as StreamEvent;
      onEvent(parsed);
      if (parsed.type === "completed" || parsed.type === "failed") {
        source.close();
      }
    } catch {
      // ignore malformed event
    }
  };
  source.onerror = () => {
    onError?.();
    source.close();
  };
  return () => source.close();
}
