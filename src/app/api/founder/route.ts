import { NextResponse } from "next/server";
import { requireContentEditor } from "../../../lib/session-server";
import {
  getFounderDb,
  FOUNDER_COLLECTION,
  FOUNDER_IMAGES_COLLECTION,
  type FounderContentDoc,
  type FounderImageDoc,
} from "../../../lib/founder-server";
import {
  DEFAULT_FOUNDER_CONTENT,
  normalizeFounderContent,
  type FounderImage,
  type FounderPayload,
} from "../../../lib/founder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* --------------------------------- GET ---------------------------------- */
/**
 * Everything the public section needs in one round trip: the copy plus the
 * image list, ordered for the slider. Never returns binary — the bytes are
 * streamed from /api/founder/images/[id].
 *
 * Degrades to the shipped defaults rather than an error status: a database
 * hiccup should leave the section rendering, not blank.
 */
export async function GET() {
  const fallback: FounderPayload = {
    content: DEFAULT_FOUNDER_CONTENT,
    images: [],
  };

  try {
    const db = await getFounderDb();

    const [doc, imageDocs] = await Promise.all([
      db.collection<FounderContentDoc>(FOUNDER_COLLECTION).findOne({}),
      db
        .collection<FounderImageDoc>(FOUNDER_IMAGES_COLLECTION)
        .find({}, { projection: { fileId: 0 } })
        .sort({ order: 1, createdAt: 1 })
        .toArray(),
    ]);

    const images: FounderImage[] = imageDocs.map((d, i) => ({
      _id: String(d._id),
      title: d.title,
      contentType: d.contentType,
      size: d.size,
      // Re-index on read so a gap left by a delete never reaches the client.
      order: i,
      createdAt: toIso(d.createdAt),
      version: toMillis(d.updatedAt ?? d.createdAt),
    }));

    return NextResponse.json({
      content: normalizeFounderContent(doc),
      images,
    } satisfies FounderPayload);
  } catch (err) {
    console.error("❌ GET /founder failed, serving defaults:", err);
    return NextResponse.json(fallback);
  }
}

/* --------------------------------- PUT ---------------------------------- */
/** Save the section copy (heading, subtitle, body paragraphs, quote chip). */
export async function PUT(req: Request) {
  const denied = await requireContentEditor();
  if (denied) return denied;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    // Normalizing before the write means the stored document is always
    // complete and length-capped, whatever the client sent.
    const content = normalizeFounderContent(body);

    const db = await getFounderDb();
    await db
      .collection<FounderContentDoc>(FOUNDER_COLLECTION)
      .updateOne({}, { $set: { ...content, updatedAt: new Date() } }, { upsert: true });

    return NextResponse.json({ success: true, content });
  } catch (err) {
    console.error("❌ PUT /founder failed:", err);
    return NextResponse.json({ error: "Could not save changes." }, { status: 500 });
  }
}

function toDate(value: Date | string | undefined): Date {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function toIso(value: Date | string | undefined): string {
  return toDate(value).toISOString();
}

function toMillis(value: Date | string | undefined): number {
  return toDate(value).getTime();
}
