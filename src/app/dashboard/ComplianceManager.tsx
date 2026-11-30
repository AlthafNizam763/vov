"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  FileText,
  FileUp,
  Loader2,
  Save,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { useConfirm } from "./ConfirmDialog";
import {
  COMPLIANCE_DOC_CATEGORIES,
  DEFAULT_COMPLIANCE_DETAILS,
  MAX_COMPLIANCE_PDF_BYTES,
  complianceDocHref,
  type ComplianceDetails,
  type ComplianceDocCategory,
  type ComplianceDocument,
  type CompliancePayload,
} from "../../lib/compliance";
import { formatBytes } from "../../lib/media";

type Status = { kind: "success" | "error"; text: string } | null;

export default function ComplianceManager({ canEdit }: { canEdit: boolean }) {
  const { confirm, confirmDialog } = useConfirm();
  const [details, setDetails] = useState<ComplianceDetails>(
    DEFAULT_COMPLIANCE_DETAILS
  );
  const [documents, setDocuments] = useState<ComplianceDocument[] | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsStatus, setDetailsStatus] = useState<Status>(null);

  const [category, setCategory] =
    useState<ComplianceDocCategory>("certificate");
  const [title, setTitle] = useState("");
  const [fiscalYear, setFiscalYear] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [docStatus, setDocStatus] = useState<Status>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/compliance", { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: CompliancePayload) => {
        if (payload?.details) setDetails(payload.details);
        setDocuments(Array.isArray(payload?.documents) ? payload.documents : []);
      })
      .catch(() => setDocuments([]));
  }, []);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || savingDetails) return;

    setSavingDetails(true);
    setDetailsStatus(null);
    try {
      const res = await fetch("/api/compliance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDetailsStatus({
          kind: "error",
          text: payload.error || "Could not save compliance details.",
        });
        return;
      }
      if (payload.details) setDetails(payload.details);
      setDetailsStatus({
        kind: "success",
        text: "Legal & CSR registration details saved.",
      });
    } catch {
      setDetailsStatus({
        kind: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setSavingDetails(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || uploading) return;

    if (!file) {
      setDocStatus({ kind: "error", text: "Choose a PDF file to upload." });
      return;
    }
    if (file.type && file.type !== "application/pdf") {
      setDocStatus({ kind: "error", text: "Only PDF files are supported." });
      return;
    }
    if (file.size > MAX_COMPLIANCE_PDF_BYTES) {
      setDocStatus({
        kind: "error",
        text: `PDF exceeds ${formatBytes(MAX_COMPLIANCE_PDF_BYTES)} limit.`,
      });
      return;
    }

    const formData = new FormData();
    formData.append("category", category);
    formData.append(
      "title",
      title.trim() || file.name.replace(/\.pdf$/i, "")
    );
    formData.append("fiscalYear", fiscalYear.trim());
    formData.append("file", file);

    setUploading(true);
    setDocStatus(null);
    try {
      const res = await fetch("/api/compliance/docs", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload?._id) {
        setDocStatus({
          kind: "error",
          text: payload.error || "Upload failed. Please try again.",
        });
        return;
      }

      setDocuments((prev) => [payload as ComplianceDocument, ...(prev ?? [])]);
      setTitle("");
      setFiscalYear("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setDocStatus({ kind: "success", text: "PDF uploaded and published." });
    } catch {
      setDocStatus({
        kind: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (doc: ComplianceDocument) => {
    const ok = await confirm({
      title: "Delete compliance PDF?",
      message: `Remove "${doc.title}" from the public Compliance & Transparency section?`,
    });
    if (!ok) return;

    setDeletingId(doc._id);
    setDocStatus(null);
    try {
      const res = await fetch("/api/compliance/docs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: doc._id }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setDocStatus({
          kind: "error",
          text: err.error || "Could not delete document.",
        });
        return;
      }
      setDocuments((prev) => prev?.filter((d) => d._id !== doc._id) ?? null);
      setDocStatus({ kind: "success", text: "Document removed." });
    } catch {
      setDocStatus({
        kind: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-10">
      <div>
        <h3 className="font-display font-bold text-ink text-lg mb-1">
          Legal Compliance &amp; Transparency
        </h3>
        <p className="text-sm text-slate-500">
          Display official Trust/Society, 12A, 80G, MCA CSR-1, and NGO Darpan
          registration numbers along with downloadable PDF certificates, annual
          reports, and audited financial statements.
        </p>
      </div>

      {/* Registration Numbers Form */}
      <form onSubmit={handleSaveDetails} className="max-w-2xl space-y-4">
        <h4 className="font-semibold text-ink">Statutory Registration Numbers</h4>
        <fieldset
          disabled={!canEdit}
          className="grid sm:grid-cols-2 gap-4 border-0 p-0 m-0 disabled:opacity-70"
        >
          <div>
            <label className="dash-label" htmlFor="comp-trust-reg">
              Trust / Society Registration No.
            </label>
            <input
              id="comp-trust-reg"
              type="text"
              value={details.trustRegNumber}
              onChange={(e) =>
                setDetails({ ...details, trustRegNumber: e.target.value })
              }
              placeholder="e.g. 123/IV/2018"
              className="dash-input"
            />
          </div>
          <div>
            <label className="dash-label" htmlFor="comp-trust-year">
              Registration Year
            </label>
            <input
              id="comp-trust-year"
              type="text"
              value={details.trustRegYear}
              onChange={(e) =>
                setDetails({ ...details, trustRegYear: e.target.value })
              }
              placeholder="e.g. 2018"
              className="dash-input"
            />
          </div>
          <div>
            <label className="dash-label" htmlFor="comp-12a">
              12A Registration Number (URN)
            </label>
            <input
              id="comp-12a"
              type="text"
              value={details.urn12A}
              onChange={(e) =>
                setDetails({ ...details, urn12A: e.target.value })
              }
              placeholder="16-character 12A URN"
              className="dash-input"
            />
          </div>
          <div>
            <label className="dash-label" htmlFor="comp-80g">
              80G Tax Exemption Number (URN)
            </label>
            <input
              id="comp-80g"
              type="text"
              value={details.urn80G}
              onChange={(e) =>
                setDetails({ ...details, urn80G: e.target.value })
              }
              placeholder="16-character 80G URN"
              className="dash-input"
            />
          </div>
          <div>
            <label className="dash-label" htmlFor="comp-csr1">
              MCA CSR-1 Registration Number
            </label>
            <input
              id="comp-csr1"
              type="text"
              value={details.csr1Number}
              onChange={(e) =>
                setDetails({ ...details, csr1Number: e.target.value })
              }
              placeholder="e.g. CSR000XXXXX"
              className="dash-input"
            />
          </div>
          <div>
            <label className="dash-label" htmlFor="comp-darpan">
              NITI Aayog NGO Darpan ID
            </label>
            <input
              id="comp-darpan"
              type="text"
              value={details.darpanId}
              onChange={(e) =>
                setDetails({ ...details, darpanId: e.target.value })
              }
              placeholder="e.g. KL/20XX/XXXXXXX"
              className="dash-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="dash-label" htmlFor="comp-pan">
              Organization PAN (printed on 80G receipts)
            </label>
            <input
              id="comp-pan"
              type="text"
              value={details.panNumber}
              onChange={(e) =>
                setDetails({ ...details, panNumber: e.target.value.toUpperCase() })
              }
              placeholder="e.g. AABTV1234C"
              className="dash-input"
            />
          </div>
        </fieldset>

        {detailsStatus && (
          <p
            role={detailsStatus.kind === "success" ? "status" : "alert"}
            className={`flex items-center gap-1.5 text-sm ${
              detailsStatus.kind === "success"
                ? "text-emerald-600"
                : "text-red-600"
            }`}
          >
            {detailsStatus.kind === "success" && (
              <Check className="w-4 h-4 shrink-0" />
            )}
            {detailsStatus.text}
          </p>
        )}

        {canEdit && (
          <button
            type="submit"
            disabled={savingDetails}
            className="btn btn-brand"
          >
            <Save className="w-4 h-4" />
            {savingDetails ? "Saving…" : "Save Compliance Details"}
          </button>
        )}
      </form>

      {/* PDF Upload & List */}
      <div className="space-y-5">
        <div>
          <h4 className="font-semibold text-ink">
            Downloadable PDFs (Certificates, Annual Reports, Audited Financials)
          </h4>
          <p className="text-sm text-slate-500">
            Upload PDF files up to {formatBytes(MAX_COMPLIANCE_PDF_BYTES)}. They
            appear immediately on the homepage Compliance section.
          </p>
        </div>

        {canEdit && (
          <form onSubmit={handleUploadDoc} className="max-w-2xl space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="dash-label" htmlFor="doc-category">
                  Category
                </label>
                <select
                  id="doc-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ComplianceDocCategory)
                  }
                  className="dash-input"
                >
                  {COMPLIANCE_DOC_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="dash-label" htmlFor="doc-fy">
                  Fiscal Year / Label (optional)
                </label>
                <input
                  id="doc-fy"
                  type="text"
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  placeholder="e.g. FY 2024-25"
                  className="dash-input"
                />
              </div>
            </div>

            <div>
              <label className="dash-label" htmlFor="doc-title">
                Document Title
              </label>
              <input
                id="doc-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 80G Approval Certificate / Audited Financial Statement"
                className="dash-input"
              />
            </div>

            <div>
              <label className="dash-label" htmlFor="doc-pdf">
                PDF File
              </label>
              <input
                id="doc-pdf"
                ref={fileRef}
                type="file"
                accept="application/pdf"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setDocStatus(null);
                }}
                className="w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:font-semibold file:cursor-pointer hover:file:bg-brand-100 transition"
              />
            </div>

            {docStatus && (
              <p
                role={docStatus.kind === "success" ? "status" : "alert"}
                className={`flex items-center gap-1.5 text-sm ${
                  docStatus.kind === "success"
                    ? "text-emerald-600"
                    : "text-red-600"
                }`}
              >
                {docStatus.kind === "success" && (
                  <Check className="w-4 h-4 shrink-0" />
                )}
                {docStatus.text}
              </p>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="btn btn-primary w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Uploading PDF…
                </>
              ) : (
                <>
                  <FileUp className="w-4 h-4" /> Upload PDF Document
                </>
              )}
            </button>
          </form>
        )}

        {/* Uploaded Docs List */}
        {documents === null ? (
          <div className="py-10 grid place-items-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-2xl border border-black/5 bg-white/60 py-10 text-center text-sm text-slate-400">
            No compliance PDFs uploaded yet.
          </div>
        ) : (
          <div className="space-y-2 max-w-2xl">
            {documents.map((doc) => (
              <div
                key={doc._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-black/5 bg-white/75 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-accent-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {doc.title}
                      {doc.fiscalYear ? ` (${doc.fiscalYear})` : ""}
                    </p>
                    <p className="text-xs text-slate-400">
                      {COMPLIANCE_DOC_CATEGORIES.find(
                        (c) => c.key === doc.category
                      )?.label || doc.category}{" "}
                      · {formatBytes(doc.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={complianceDocHref(doc._id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${doc.title}`}
                    className="grid place-items-center w-8 h-8 rounded-lg text-brand-600 hover:bg-brand-50 transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={deletingId === doc._id}
                      onClick={() => handleDeleteDoc(doc)}
                      aria-label={`Delete ${doc.title}`}
                      className="grid place-items-center w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 transition disabled:opacity-40"
                    >
                      {deletingId === doc._id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {confirmDialog}
    </section>
  );
}
