import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import {
  getFounderBucket,
  getFounderDb,
  FOUNDER_IMAGES_COLLECTION,
  type FounderImageDoc,
} from "../../../../../lib/founder-server";
import { streamGridFsFile } from "../../../../../lib/gridfs-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stream the bytes for one founder image out of GridFS. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid image id" }, { status: 400 });
    }

    const db = await getFounderDb();
    const doc = await db
      .collection<FounderImageDoc>(FOUNDER_IMAGES_COLLECTION)
      .findOne({ _id: new ObjectId(id) });

    if (!doc?.fileId) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const bucket = await getFounderBucket();
    return streamGridFsFile(req, bucket, doc.fileId, {
      contentType: doc.contentType,
      filename: doc.title || "founder",
    });
  } catch (err) {
    console.error("❌ GET /founder/images/[id] failed:", err);
    return NextResponse.json({ error: "Could not load image" }, { status: 500 });
  }
}
