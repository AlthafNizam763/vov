import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import {
  getComplianceBucket,
  getComplianceDb,
  COMPLIANCE_DOCS_COLLECTION,
  type ComplianceFileDoc,
} from "../../../../../lib/compliance-server";
import { streamGridFsFile } from "../../../../../lib/gridfs-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
    }

    const db = await getComplianceDb();
    const doc = await db
      .collection<ComplianceFileDoc>(COMPLIANCE_DOCS_COLLECTION)
      .findOne({ _id: new ObjectId(id) });

    if (!doc?.fileId) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const safeName = `${(doc.title || "document").replace(/[^a-zA-Z0-9._-]+/g, "_")}.pdf`;
    const bucket = await getComplianceBucket();
    return streamGridFsFile(req, bucket, doc.fileId, {
      contentType: doc.contentType || "application/pdf",
      filename: safeName,
    });
  } catch (err) {
    console.error("❌ GET /compliance/docs/[id] failed:", err);
    return NextResponse.json({ error: "Could not load document." }, { status: 500 });
  }
}
