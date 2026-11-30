"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  FileText,
  Download,
  Building2,
  Landmark,
  Award,
  BadgeCheck,
  Mail,
} from "lucide-react";
import Reveal from "./Reveal";
import {
  COMPLIANCE_DOC_CATEGORIES,
  DEFAULT_COMPLIANCE_DETAILS,
  complianceDocHref,
  type ComplianceDetails,
  type ComplianceDocument,
  type CompliancePayload,
} from "../../lib/compliance";

export default function Compliance() {
  const [details, setDetails] = useState<ComplianceDetails>(DEFAULT_COMPLIANCE_DETAILS);
  const [documents, setDocuments] = useState<ComplianceDocument[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    fetch("/api/compliance", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: CompliancePayload | null) => {
        if (cancelled || !payload) return;
        if (payload.details) setDetails(payload.details);
        if (Array.isArray(payload.documents)) setDocuments(payload.documents);
      })
      .catch(() => {
        /* Fall back gracefully */
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  const trustValue = details.trustRegNumber
    ? details.trustRegYear
      ? `${details.trustRegNumber} (${details.trustRegYear})`
      : details.trustRegNumber
    : "";

  const credentials = [
    {
      label: "Trust / Society Registration",
      sub: "Registered Charitable Trust (Kerala)",
      value: trustValue,
      Icon: Building2,
    },
    {
      label: "12A Registration Number (URN)",
      sub: "Income Tax Act Exemption",
      value: details.urn12A,
      Icon: Landmark,
    },
    {
      label: "80G Tax Exemption Number (URN)",
      sub: "Donor Income Tax Deduction",
      value: details.urn80G,
      Icon: BadgeCheck,
    },
    {
      label: "MCA CSR-1 Registration Number",
      sub: "Ministry of Corporate Affairs CSR Eligibility",
      value: details.csr1Number,
      Icon: ShieldCheck,
    },
    {
      label: "NITI Aayog NGO Darpan ID",
      sub: "Government of India NGO Registry",
      value: details.darpanId,
      Icon: Award,
    },
  ];

  return (
    <section id="compliance" className="relative bg-white py-24 overflow-hidden">
      <span className="blob blob-brand w-96 h-96 -top-20 left-[-8rem] opacity-20" />
      <span className="blob blob-accent w-80 h-80 bottom-0 right-[-6rem] opacity-20" />

      <div className="relative max-w-6xl mx-auto px-6">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <span className="eyebrow">Legal Compliance &amp; Transparency</span>
              <h2 className="section-title text-3xl md:text-[2.5rem] mt-4">
                Verified Governance &amp;{" "}
                <span className="text-gradient">CSR Readiness</span>
              </h2>
              <p className="text-slate-600 mt-3 leading-relaxed">
                Voice of the Voiceless maintains statutory tax, trust, and CSR
                compliance records for corporate CSR committees, institutional
                grantmakers, and individual donors.
              </p>
            </div>

            <a
              href="mailto:csr@voiceofthevoiceless.co.in?subject=CSR%20Compliance%20%26%20Due%20Diligence%20Inquiry"
              className="btn btn-outline shrink-0 self-start md:self-auto"
            >
              <Mail className="w-4 h-4" />
              CSR Desk: csr@voiceofthevoiceless.co.in
            </a>
          </div>
        </Reveal>

        {/* Statutory Registration Numbers Grid */}
        <Reveal delay={0.1}>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
            {credentials.map(({ label, sub, value, Icon }) => (
              <div
                key={label}
                className="rounded-2xl bg-canvas border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-start gap-3.5">
                  <span className="grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shrink-0 shadow-sm">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {label}
                    </p>
                    <p className="font-mono text-sm sm:text-base font-bold text-ink mt-1 break-all">
                      {value ? (
                        value
                      ) : loaded ? (
                        <span className="font-sans font-medium text-slate-500 text-sm">
                          Available via CSR Desk
                        </span>
                      ) : (
                        <span className="inline-block h-4 w-32 rounded bg-slate-200 animate-pulse" />
                      )}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{sub}</p>
                  </div>
                </div>
              </div>
            ))}

            {/* 80G & PAN Summary Card */}
            <div className="rounded-2xl bg-gradient-to-br from-brand-900 to-accent-800 text-white p-5 shadow-md flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-accent-300">
                  Donor Tax Benefit &amp; PAN
                </p>
                <p className="font-display font-bold text-lg mt-1">
                  Eligible for 80G Receipts
                </p>
                <p className="text-xs text-white/80 mt-1.5 leading-relaxed">
                  {details.panNumber
                    ? `Organization PAN: ${details.panNumber}`
                    : "Automated 80G donation receipts generated after every online contribution."}
                </p>
              </div>
              <a
                href="mailto:csr@voiceofthevoiceless.co.in?subject=Request%20for%20CSR%20Documents"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-300 hover:text-white transition-colors"
              >
                Request CSR Due-Diligence Pack →
              </a>
            </div>
          </div>
        </Reveal>

        {/* Downloadable Certificates, Annual Reports & Audited Financials */}
        <Reveal delay={0.15}>
          <div className="rounded-[1.75rem] bg-canvas border border-slate-200/80 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h3 className="font-display font-bold text-xl text-ink">
                  Official Certificates, Annual Reports &amp; Audited Financials
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Download verified PDF records for CSR committee evaluation and grant
                  reviews.
                </p>
              </div>
            </div>

            {documents.length > 0 ? (
              <div className="grid md:grid-cols-3 gap-6">
                {COMPLIANCE_DOC_CATEGORIES.map((cat) => {
                  const catDocs = documents.filter((d) => d.category === cat.key);
                  return (
                    <div
                      key={cat.key}
                      className="rounded-2xl bg-white border border-black/5 p-5 shadow-sm flex flex-col"
                    >
                      <h4 className="font-display font-bold text-sm text-brand-700 uppercase tracking-wide mb-3">
                        {cat.label}
                      </h4>
                      {catDocs.length === 0 ? (
                        <p className="text-xs text-slate-500 my-auto py-3">
                          Available on request at{" "}
                          <a
                            href="mailto:csr@voiceofthevoiceless.co.in"
                            className="text-brand-600 underline"
                          >
                            csr@voiceofthevoiceless.co.in
                          </a>
                        </p>
                      ) : (
                        <ul className="space-y-2.5">
                          {catDocs.map((doc) => (
                            <li key={doc._id}>
                              <a
                                href={complianceDocHref(doc._id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group flex items-center justify-between gap-2 rounded-xl bg-canvas px-3.5 py-2.5 text-sm font-medium text-ink hover:bg-brand-50 hover:text-brand-700 transition-colors"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-4 h-4 text-accent-600 shrink-0" />
                                  <span className="truncate">
                                    {doc.title}
                                    {doc.fiscalYear ? ` (${doc.fiscalYear})` : ""}
                                  </span>
                                </span>
                                <Download className="w-4 h-4 text-slate-400 group-hover:text-brand-600 shrink-0" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid md:grid-cols-3 gap-4">
                {COMPLIANCE_DOC_CATEGORIES.map((cat) => (
                  <div
                    key={cat.key}
                    className="rounded-2xl bg-white border border-black/5 p-5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <h4 className="font-display font-bold text-sm text-ink">
                        {cat.label}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1">
                        Verified PDF available from our CSR compliance desk.
                      </p>
                    </div>
                    <a
                      href={`mailto:csr@voiceofthevoiceless.co.in?subject=${encodeURIComponent(
                        `Request: ${cat.label}`
                      )}`}
                      aria-label={`Request ${cat.label}`}
                      className="grid place-items-center w-9 h-9 rounded-xl bg-brand-50 text-brand-700 hover:bg-brand-100 shrink-0 transition"
                    >
                      <FileText className="w-4 h-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
