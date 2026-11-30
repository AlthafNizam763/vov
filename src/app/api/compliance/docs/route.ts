import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { requireContentEditor } from "../../../../lib/session-server";
import {
  getComplianceBucket,
  getComplianceDb,
  COMPLIANCE_DOCS_COLLECTION,
  type ComplianceFileDoc,
} from "../../../../lib/compliance-server";
import {
  MAX_COMPLIANCE_PDF_BYTES,
  parseComplianceCategory,
  type ComplianceDocument,
} from "../../../../lib/compliance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Upload must be sent as multipart/form-data." },
        { status: 400 }
      );
    }

    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (declaredLength > MAX_COMPLIANCE_PDF_BYTES + 1024 * 1024) {
      return NextResponse.json({ error: "PDF file is too large (max 15 MB)." }, { status: 413 });
    }

    const formData = await req.formData();
    const category = parseComplianceCategory(formData.get("category"));
    if (!category) {
      return NextResponse.json({ error: "Invalid document category." }, { status: 400 });
    }

    const file = formData.get("file") as File | null;
    if (!file || file.size === 0) {
      return NextResponse.json({ error: "Choose a PDF file to upload." }, { status: 400 });
    }
    if (file.size > MAX_COMPLIANCE_PDF_BYTES) {
      return NextResponse.json({ error: "PDF file exceeds 15 MB limit." }, { status: 400 });
    }
    if (file.type && file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF documents are allowed." }, { status: 400 });
    }

    const title =
      ((formData.get("title") as string) || "").trim().slice(0, 140) ||
      file.name.replace(/\.pdf$/i, "") ||
      "Compliance Document";
    const fiscalYear = ((formData.get("fiscalYear") as string) || "").trim().slice(0, 30);

    const bucket = await getComplianceBucket();
    const upload = bucket.openUploadStream(file.name, {
      contentType: "application/pdf",
      metadata: { category, title, fiscalYear },
    });

    await pipeline(
      Readable.fromWeb(file.stream() as Parameters<typeof Readable.fromWeb>[0]),
      upload
    );

    const now = new Date();
    const doc: ComplianceFileDoc = {
      title,
      category,
      fiscalYear,
      contentType: "application/pdf",
      size: file.size,
      fileId: upload.id as ObjectId,
      createdAt: now,
    };

    const db = await getComplianceDb();
    const result = await db
      .collection<ComplianceFileDoc>(COMPLIANCE_DOCS_COLLECTION)
      .insertOne(doc);

    const responseDoc: ComplianceDocument = {
      _id: String(result.insertedId),
      title: doc.title,
      category: doc.category,
      fiscalYear: doc.fiscalYear,
      contentType: doc.contentType,
      size: doc.size,
      createdAt: now.toISOString(),
    };

    return NextResponse.json(responseDoc, { status: 201 });
  } catch (err) {
    console.error("❌ POST /compliance/docs failed:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const { id } = await req.json().catch(() => ({ id: undefined }));
    if (!id || typeof id !== "string" || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
    }

    const db = await getComplianceDb();
    const collection = db.collection<ComplianceFileDoc>(COMPLIANCE_DOCS_COLLECTION);
    const doc = await collection.findOne({ _id: new ObjectId(id) });
    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    await collection.deleteOne({ _id: new ObjectId(id) });

    if (doc.fileId) {
      const bucket = await getComplianceBucket();
      await bucket.delete(doc.fileId).catch((err) => {
        console.warn("⚠️ Compliance GridFS delete skipped:", err?.message);
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE /compliance/docs failed:", err);
    return NextResponse.json({ error: "Database error." }, { status: 500 });
  }
}
