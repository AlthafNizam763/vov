/**
 * Shared types, defaults, and validation rules for the Legal Compliance &
 * Transparency section, used by the public section, API routes, and dashboard.
 */

export type ComplianceDocCategory =
  | "certificate"
  | "annual-report"
  | "financial-statement";

export const COMPLIANCE_DOC_CATEGORIES: {
  key: ComplianceDocCategory;
  label: string;
}[] = [
  { key: "certificate", label: "Registration & Tax Certificates" },
  { key: "annual-report", label: "Annual Reports" },
  { key: "financial-statement", label: "Audited Financial Statements" },
];

export type ComplianceDetails = {
  trustRegNumber: string;
  trustRegYear: string;
  urn12A: string;
  urn80G: string;
  csr1Number: string;
  darpanId: string;
  panNumber: string;
};

export type ComplianceDocument = {
  _id: string;
  title: string;
  category: ComplianceDocCategory;
  fiscalYear: string;
  contentType: string;
  size: number;
  createdAt: string;
};

export type CompliancePayload = {
  details: ComplianceDetails;
  documents: ComplianceDocument[];
};

/**
 * Empty strings indicate fields not yet entered in the Admin Dashboard.
 * Never ship fabricated statutory numbers.
 */
export const DEFAULT_COMPLIANCE_DETAILS: ComplianceDetails = {
  trustRegNumber: "",
  trustRegYear: "",
  urn12A: "",
  urn80G: "",
  csr1Number: "",
  darpanId: "",
  panNumber: "",
};

export const MAX_COMPLIANCE_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

export function complianceDocHref(id: string): string {
  return `/api/compliance/docs/${id}`;
}

export function parseComplianceCategory(
  value: unknown
): ComplianceDocCategory | null {
  if (
    value === "certificate" ||
    value === "annual-report" ||
    value === "financial-statement"
  ) {
    return value;
  }
  return null;
}

export function normalizeComplianceDetails(
  raw: Partial<ComplianceDetails> | null | undefined
): ComplianceDetails {
  const clean = (v: unknown, max = 120): string =>
    typeof v === "string" ? v.trim().slice(0, max) : "";

  return {
    trustRegNumber: clean(raw?.trustRegNumber),
    trustRegYear: clean(raw?.trustRegYear, 20),
    urn12A: clean(raw?.urn12A),
    urn80G: clean(raw?.urn80G),
    csr1Number: clean(raw?.csr1Number),
    darpanId: clean(raw?.darpanId),
    panNumber: clean(raw?.panNumber, 20).toUpperCase(),
  };
}
