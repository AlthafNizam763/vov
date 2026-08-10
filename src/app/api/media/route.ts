import { NextResponse } from "next/server";
import { ObjectId, type Filter } from "mongodb";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { requireContentEditor } from "../../../lib/session-server";
import {
  getMediaBucket,
  getMediaDb,
  MEDIA_COLLECTION,
  type MediaDoc,
} from "../../../lib/media-server";
import {
  maxBytesFor,
  parseMediaType,
  validateMediaFile,
  type MediaItem,
} from "../../../lib/media";

export const runtime = "nodejs";
// Uploads and the gallery listing must never be cached at the route level.
export const dynamic = "force-dynamic";

/* --------------------------------- GET ---------------------------------- */
/**
 * List gallery metadata, newest first. Never returns binary — the bytes are
 * streamed separately from /api/media/[id], so this stays small even with a
 * gallery full of video.
 *
 * `?type=image` / `?type=video` filters to one section.
 */
export async function GET(req: Request) {
  try {
    const typeParam = new URL(req.url).searchParams.get("type");
    const filter: Filter<MediaDoc> = {};

    if (typeParam) {
      const type = parseMediaType(typeParam);
      if (!type) {
        return NextResponse.json(
          { error: "type must be 'image' or 'video'." },
          { status: 400 }
        );
      }
      filter.type = type;
    }

    const db = await getMediaDb();
    const docs = await db
      .collection<MediaDoc>(MEDIA_COLLECTION)
      .find(filter, { projection: { fileId: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    const items: MediaItem[] = docs.map((d) => ({
      _id: String(d._id),
      type: d.type,
      title: d.title,
      contentType: d.contentType,
      size: d.size,
      createdAt: (d.createdAt instanceof Date
        ? d.createdAt
        : new Date(d.createdAt)
      ).toISOString(),
    }));

    return NextResponse.json(items);
  } catch (err) {
    console.error("❌ GET /media failed:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

/* --------------------------------- POST --------------------------------- */
/** Upload one image or video (multipart/form-data: type, title, file). */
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

    // Reject an oversized body before parsing it, so a 2 GB upload can't be
    // buffered into memory just to be rejected afterwards.
    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (declaredLength > maxBytesFor("video") + 1024 * 1024) {
      return NextResponse.json({ error: "File is too large." }, { status: 413 });
    }

    const formData = await req.formData();

    const type = parseMediaType(formData.get("type"));
    if (!type) {
      return NextResponse.json(
        { error: "type must be 'image' or 'video'." },
        { status: 400 }
      );
    }

    const file = formData.get("file") as File | null;
    const invalid = validateMediaFile(type, file);
    if (invalid || !file) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }

    // Cross-check the declared kind against the real MIME type, so a video
    // can't be filed under Images (which would break that section's rendering).
    if (file.type && !file.type.startsWith(`${type}/`)) {
      return NextResponse.json(
        {
          error: `That file is not ${type === "image" ? "an image" : "a video"}. Upload it under the ${
            file.type.startsWith("video/") ? "Videos" : "Images"
          } tab instead.`,
        },
        { status: 400 }
      );
    }

    const title =
      ((formData.get("title") as string) || "").trim() ||
      file.name.replace(/\.[^.]+$/, "") ||
      (type === "image" ? "Untitled image" : "Untitled video");

    const bucket = await getMediaBucket();
    const upload = bucket.openUploadStream(file.name, {
      contentType: file.type || "application/octet-stream",
      metadata: { type, title },
    });

    // Stream straight through to GridFS instead of buffering the whole file.
    await pipeline(
      Readable.fromWeb(file.stream() as Parameters<typeof Readable.fromWeb>[0]),
      upload
    );

    const doc: MediaDoc = {
      type,
      title,
      contentType: file.type || "application/octet-stream",
      size: file.size,
      fileId: upload.id as ObjectId,
      createdAt: new Date(),
    };

    const db = await getMediaDb();
    const result = await db.collection<MediaDoc>(MEDIA_COLLECTION).insertOne(doc);

    const item: MediaItem = {
      _id: String(result.insertedId),
      type: doc.type,
      title: doc.title,
      contentType: doc.contentType,
      size: doc.size,
      createdAt: doc.createdAt.toISOString(),
    };

    return NextResponse.json(item, { status: 201 });
  } catch (err) {
    console.error("❌ POST /media failed:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

/* -------------------------------- DELETE -------------------------------- */
/** Remove a media item — both its metadata document and its GridFS bytes. */
export async function DELETE(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const { id } = await req.json().catch(() => ({ id: undefined }));
    if (!id || typeof id !== "string" || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid media id" }, { status: 400 });
    }

    const db = await getMediaDb();
    const collection = db.collection<MediaDoc>(MEDIA_COLLECTION);

    const doc = await collection.findOne({ _id: new ObjectId(id) });
    if (!doc) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }

    // Drop the metadata first: an orphaned GridFS blob is invisible to users,
    // whereas a metadata row pointing at deleted bytes renders as broken media.
    await collection.deleteOne({ _id: new ObjectId(id) });

    if (doc.fileId) {
      const bucket = await getMediaBucket();
      await bucket.delete(doc.fileId).catch((err) => {
        // Already gone (e.g. a retried delete) — the user-visible outcome is
        // the same, so don't fail the request over it.
        console.warn("⚠️ GridFS delete skipped:", err?.message);
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE /media failed:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
