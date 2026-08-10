import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { requireContentEditor } from "../../../../lib/session-server";
import {
  getFounderBucket,
  getFounderDb,
  FOUNDER_IMAGES_COLLECTION,
  type FounderImageDoc,
} from "../../../../lib/founder-server";
import { MAX_FOUNDER_IMAGES, type FounderImage } from "../../../../lib/founder";
import { MAX_IMAGE_BYTES, validateMediaFile } from "../../../../lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* --------------------------------- POST --------------------------------- */
/** Add one founder image (multipart/form-data: file, optional title). */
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

    // Reject an oversized body before parsing it, so a huge upload can't be
    // buffered into memory just to be rejected afterwards.
    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (declaredLength > MAX_IMAGE_BYTES + 1024 * 1024) {
      return NextResponse.json({ error: "Image is too large." }, { status: 413 });
    }

    const db = await getFounderDb();
    const collection = db.collection<FounderImageDoc>(FOUNDER_IMAGES_COLLECTION);

    const existing = await collection.countDocuments();
    if (existing >= MAX_FOUNDER_IMAGES) {
      return NextResponse.json(
        {
          error: `The founder section holds at most ${MAX_FOUNDER_IMAGES} images. Delete one before adding another.`,
        },
        { status: 409 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    const invalid = validateMediaFile("image", file);
    if (invalid || !file) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }
    if (file.type && !file.type.startsWith("image/")) {
      return NextResponse.json({ error: "That file is not an image." }, { status: 400 });
    }

    const title = readTitle(formData, file);
    const now = new Date();

    // Append to the end of the slider. `order` is only ever a sort key — the
    // GET route re-indexes it, so gaps from deletes are harmless.
    const last = await collection.findOne({}, { sort: { order: -1 } });
    const order = (last?.order ?? -1) + 1;

    const fileId = await storeBytes(file);

    const doc: FounderImageDoc = {
      title,
      contentType: file.type || "application/octet-stream",
      size: file.size,
      order,
      fileId,
      createdAt: now,
      updatedAt: now,
    };

    const result = await collection.insertOne(doc);

    return NextResponse.json(
      {
        _id: String(result.insertedId),
        title: doc.title,
        contentType: doc.contentType,
        size: doc.size,
        order: doc.order,
        createdAt: now.toISOString(),
        version: now.getTime(),
      } satisfies FounderImage,
      { status: 201 }
    );
  } catch (err) {
    console.error("❌ POST /founder/images failed:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

/* --------------------------------- PUT ---------------------------------- */
/**
 * Two operations share this verb, told apart by content type:
 *  - multipart/form-data (id, file, optional title) → replace one image
 *  - application/json ({ order: string[] })         → reorder the slider
 */
export async function PUT(req: Request) {
  const denied = await requireContentEditor();
  if (denied) return denied;

  const contentType = req.headers.get("content-type") || "";
  return contentType.includes("multipart/form-data")
    ? replaceImage(req)
    : reorderImages(req);
}

async function replaceImage(req: Request) {
  try {
    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (declaredLength > MAX_IMAGE_BYTES + 1024 * 1024) {
      return NextResponse.json({ error: "Image is too large." }, { status: 413 });
    }

    const formData = await req.formData();
    const id = String(formData.get("id") || "");
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid image id" }, { status: 400 });
    }

    const db = await getFounderDb();
    const collection = db.collection<FounderImageDoc>(FOUNDER_IMAGES_COLLECTION);
    const existing = await collection.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const file = formData.get("file") as File | null;
    const rawTitle = formData.get("title");
    const titleOnly = !file || !file.size;

    // A title-only save is legitimate — the editor lets you rename without
    // re-uploading — so only validate the file when one was actually sent.
    if (!titleOnly) {
      const invalid = validateMediaFile("image", file);
      if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
      if (file.type && !file.type.startsWith("image/")) {
        return NextResponse.json({ error: "That file is not an image." }, { status: 400 });
      }
    } else if (typeof rawTitle !== "string") {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }

    const now = new Date();
    const update: Partial<FounderImageDoc> = { updatedAt: now };

    if (typeof rawTitle === "string" && rawTitle.trim()) {
      update.title = rawTitle.trim().slice(0, 160);
    }

    let oldFileId: ObjectId | null = null;

    if (!titleOnly && file) {
      update.fileId = await storeBytes(file);
      update.contentType = file.type || "application/octet-stream";
      update.size = file.size;
      if (!update.title) update.title = readTitle(formData, file);
      oldFileId = existing.fileId;
    }

    await collection.updateOne({ _id: new ObjectId(id) }, { $set: update });

    // Only drop the previous bytes once the pointer has moved, so a failure
    // above can never leave the record pointing at deleted bytes.
    if (oldFileId) {
      const bucket = await getFounderBucket();
      await bucket.delete(oldFileId).catch((err) => {
        console.warn("⚠️ GridFS delete skipped:", err?.message);
      });
    }

    return NextResponse.json({
      _id: id,
      title: update.title ?? existing.title,
      contentType: update.contentType ?? existing.contentType,
      size: update.size ?? existing.size,
      order: existing.order,
      createdAt: (existing.createdAt instanceof Date
        ? existing.createdAt
        : new Date(existing.createdAt)
      ).toISOString(),
      version: now.getTime(),
    } satisfies FounderImage);
  } catch (err) {
    console.error("❌ PUT /founder/images (replace) failed:", err);
    return NextResponse.json({ error: "Could not update the image." }, { status: 500 });
  }
}

async function reorderImages(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const ids: unknown = body?.order;

    if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !ObjectId.isValid(id))) {
      return NextResponse.json(
        { error: "Send `order` as an array of image ids." },
        { status: 400 }
      );
    }

    const db = await getFounderDb();
    const collection = db.collection<FounderImageDoc>(FOUNDER_IMAGES_COLLECTION);

    // Reject a partial list outright: applying it would leave the images not
    // mentioned sharing stale positions with the ones that moved.
    const total = await collection.countDocuments();
    const unique = new Set(ids as string[]);
    if (unique.size !== ids.length || unique.size !== total) {
      return NextResponse.json(
        { error: "The new order must list every image exactly once." },
        { status: 409 }
      );
    }

    await collection.bulkWrite(
      (ids as string[]).map((id, index) => ({
        updateOne: {
          filter: { _id: new ObjectId(id) },
          update: { $set: { order: index } },
        },
      }))
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("❌ PUT /founder/images (reorder) failed:", err);
    return NextResponse.json({ error: "Could not reorder the images." }, { status: 500 });
  }
}

/* -------------------------------- DELETE -------------------------------- */
/** Remove one founder image — metadata document and GridFS bytes alike. */
export async function DELETE(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const { id } = await req.json().catch(() => ({ id: undefined }));
    if (!id || typeof id !== "string" || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid image id" }, { status: 400 });
    }

    const db = await getFounderDb();
    const collection = db.collection<FounderImageDoc>(FOUNDER_IMAGES_COLLECTION);

    const doc = await collection.findOne({ _id: new ObjectId(id) });
    if (!doc) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    // Drop the metadata first: orphaned GridFS bytes are invisible to users,
    // whereas a metadata row pointing at deleted bytes renders as a broken img.
    await collection.deleteOne({ _id: new ObjectId(id) });

    if (doc.fileId) {
      const bucket = await getFounderBucket();
      await bucket.delete(doc.fileId).catch((err) => {
        console.warn("⚠️ GridFS delete skipped:", err?.message);
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE /founder/images failed:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

/* -------------------------------- helpers -------------------------------- */

/** Stream a upload straight into GridFS instead of buffering the whole file. */
async function storeBytes(file: File): Promise<ObjectId> {
  const bucket = await getFounderBucket();
  const upload = bucket.openUploadStream(file.name, {
    contentType: file.type || "application/octet-stream",
    metadata: { section: "founder" },
  });

  await pipeline(
    Readable.fromWeb(file.stream() as Parameters<typeof Readable.fromWeb>[0]),
    upload
  );

  return upload.id as ObjectId;
}

function readTitle(formData: FormData, file: File): string {
  return (
    ((formData.get("title") as string) || "").trim().slice(0, 160) ||
    file.name.replace(/\.[^.]+$/, "") ||
    "Founder photo"
  );
}
