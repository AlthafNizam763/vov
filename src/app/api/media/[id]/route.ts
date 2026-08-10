import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import {
  getMediaBucket,
  getMediaDb,
  MEDIA_COLLECTION,
  type MediaDoc,
} from "../../../../lib/media-server";
import { streamGridFsFile } from "../../../../lib/gridfs-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stream the bytes for one media item out of GridFS, Range requests included —
 * see `streamGridFsFile`, which the founder image route shares.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid media id" }, { status: 400 });
    }

    const db = await getMediaDb();
    const doc = await db
      .collection<MediaDoc>(MEDIA_COLLECTION)
      .findOne({ _id: new ObjectId(id) });

    if (!doc?.fileId) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }

    const bucket = await getMediaBucket();
    return streamGridFsFile(req, bucket, doc.fileId, {
      contentType: doc.contentType,
      filename: doc.title || "media",
    });
  } catch (err) {
    console.error("❌ GET /media/[id] failed:", err);
    return NextResponse.json({ error: "Could not load media" }, { status: 500 });
  }
}
