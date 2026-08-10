import { NextResponse } from "next/server";
import { Readable } from "node:stream";
import type { GridFSBucket, ObjectId } from "mongodb";

/**
 * Stream one GridFS file out as an HTTP response.
 *
 * Honours HTTP Range requests, which is not optional for video: browsers issue
 * a ranged request to seek, and a player that only ever gets 200 responses will
 * refuse to scrub and often won't report a duration either. Images never ask
 * for ranges, but they share the same code path so the two can't diverge.
 */
export async function streamGridFsFile(
  req: Request,
  bucket: GridFSBucket,
  fileId: ObjectId,
  { contentType, filename }: { contentType?: string; filename?: string } = {}
): Promise<Response> {
  // Trust the stored GridFS length over any metadata `size`: it's what the
  // download stream will actually produce, and a mismatch in Content-Length
  // makes the browser discard the response.
  const [gridFile] = await bucket.find({ _id: fileId }).limit(1).toArray();
  if (!gridFile) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  const total = gridFile.length;
  const resolvedType =
    contentType || gridFile.contentType || "application/octet-stream";

  const baseHeaders: Record<string, string> = {
    "Content-Type": resolvedType,
    "Accept-Ranges": "bytes",
    // The id is unique per upload and its bytes never change, so this can be
    // cached hard. A deleted item simply 404s under a new id.
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Disposition": `inline; filename="${encodeURIComponent(filename || "media")}"`,
  };

  const range = req.headers.get("range");

  /* ------------------------------ Full body ------------------------------ */
  if (!range) {
    const stream = bucket.openDownloadStream(fileId);
    return new Response(toWebStream(stream, req), {
      status: 200,
      headers: { ...baseHeaders, "Content-Length": String(total) },
    });
  }

  /* ---------------------------- Ranged request --------------------------- */
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) return unsatisfiable(total);

  const [, rawStart, rawEnd] = match;
  let start: number;
  let end: number;

  if (rawStart === "") {
    // Suffix form — "bytes=-500" means the last 500 bytes.
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix) || suffix <= 0) return unsatisfiable(total);
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === "" ? total - 1 : Number(rawEnd);
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
    return unsatisfiable(total);
  }

  end = Math.min(end, total - 1);

  // GridFS treats `end` as exclusive; the HTTP Content-Range end is inclusive.
  const stream = bucket.openDownloadStream(fileId, { start, end: end + 1 });

  return new Response(toWebStream(stream, req), {
    status: 206,
    headers: {
      ...baseHeaders,
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(end - start + 1),
    },
  });
}

function unsatisfiable(total: number): Response {
  return new NextResponse(null, {
    status: 416,
    headers: { "Content-Range": `bytes */${total}` },
  });
}

/**
 * Adapt a GridFS Node stream to the Web stream a Response expects, and tear it
 * down when the client disconnects — a seeking video player abandons ranged
 * requests constantly, and each orphan would otherwise hold a cursor open.
 */
function toWebStream(stream: Readable, req: Request): ReadableStream {
  req.signal?.addEventListener("abort", () => stream.destroy(), { once: true });
  return Readable.toWeb(stream) as unknown as ReadableStream;
}
