import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(__dirname, "../src");

describe("BOIT Frontend Contracts & Source Checks", () => {
  it("UploadView omits manual Analysis Title input and requires prompt + files", () => {
    const content = fs.readFileSync(path.join(SRC_DIR, "components/UploadView.tsx"), "utf8");
    assert.ok(!content.includes('id="batch-title"'), "UploadView should not have a manual title input");
    assert.ok(content.includes('id="user-prompt"'), "UploadView must render the prompt textarea");
    assert.ok(
      content.includes('.pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.txt,.md'),
      "UploadView must accept PDF, image, Excel/CSV, and TXT/MD formats",
    );
  });

  it("BatchReportView connects to SSE stream with safety polling fallback", () => {
    const content = fs.readFileSync(path.join(SRC_DIR, "components/BatchReportView.tsx"), "utf8");
    assert.ok(content.includes("subscribeBatchEvents"), "Must subscribe to SSE stream");
    assert.ok(content.includes("setInterval"), "Must include safety polling fallback");
    assert.ok(content.includes("LIVE STREAM"), "Must display live stream indicator");
    assert.ok(content.includes("Highlighted Key KPIs"), "Must highlight key KPIs section");
    assert.ok(content.includes("Direct Answer"), "Must display Direct Answer card");
    assert.ok(content.includes("Discrepancies"), "Must include Discrepancies tab");
    assert.ok(content.includes("Financial Values"), "Must include Financial Values tab");
  });

  it("api.ts exposes expected backend endpoints and omits title from createBatch", () => {
    const content = fs.readFileSync(path.join(SRC_DIR, "api.ts"), "utf8");
    assert.ok(content.includes("/batches"), "Must call /batches endpoint");
    assert.ok(content.includes("/events"), "Must subscribe to /events SSE endpoint");
    assert.ok(content.includes("/report"), "Must call /report endpoint");
    assert.ok(content.includes("/export?format="), "Must expose export URL helper");
    assert.ok(!content.includes('form.append("title"'), "createBatch should not send manual title");
  });

  it("vite.config.ts proxies /api requests to backend port 4000", () => {
    const content = fs.readFileSync(path.resolve(__dirname, "../vite.config.ts"), "utf8");
    assert.ok(content.includes('"/api"'), "Must proxy /api");
    assert.ok(content.includes("http://localhost:4000"), "Must target backend on port 4000");
  });
});
