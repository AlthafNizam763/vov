import { NextResponse } from "next/server";
import { requireContentEditor } from "../../../lib/session-server";
import {
  getComplianceDb,
  COMPLIANCE_COLLECTION,
  COMPLIANCE_DOCS_COLLECTION,
  type ComplianceDetailsDoc,
  type ComplianceFileDoc,
} from "../../../lib/compliance-server";
import {
  DEFAULT_COMPLIANCE_DETAILS,
  normalizeComplianceDetails,
  type ComplianceDocument,
  type CompliancePayload,
} from "../../../lib/compliance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const fallback: CompliancePayload = {
    details: DEFAULT_COMPLIANCE_DETAILS,
    documents: [],
  };

  try {
    const db = await getComplianceDb();

    const [doc, fileDocs] = await Promise.all([
      db.collection<ComplianceDetailsDoc>(COMPLIANCE_COLLECTION).findOne({}),
      db
        .collection<ComplianceFileDoc>(COMPLIANCE_DOCS_COLLECTION)
        .find({}, { projection: { fileId: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
    ]);

    const documents: ComplianceDocument[] = fileDocs.map((d) => ({
      _id: String(d._id),
      title: d.title,
      category: d.category,
      fiscalYear: d.fiscalYear || "",
      contentType: d.contentType,
      size: d.size,
      createdAt: (d.createdAt instanceof Date
        ? d.createdAt
        : new Date(d.createdAt)
      ).toISOString(),
    }));

    return NextResponse.json({
      details: normalizeComplianceDetails(doc),
      documents,
    } satisfies CompliancePayload);
  } catch (err) {
    console.error("❌ GET /compliance failed, serving defaults:", err);
    return NextResponse.json(fallback);
  }
}

export async function PUT(req: Request) {
  const denied = await requireContentEditor();
  if (denied) return denied;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const details = normalizeComplianceDetails(body);
    const db = await getComplianceDb();

    await db
      .collection<ComplianceDetailsDoc>(COMPLIANCE_COLLECTION)
      .updateOne({}, { $set: { ...details, updatedAt: new Date() } }, { upsert: true });

    return NextResponse.json({ success: true, details });
  } catch (err) {
    console.error("❌ PUT /compliance failed:", err);
    return NextResponse.json({ error: "Could not save compliance details." }, { status: 500 });
  }
}
