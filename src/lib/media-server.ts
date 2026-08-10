import { GridFSBucket, type Db } from "mongodb";
import clientPromise from "./mongodb";

/**
 * Server-side storage handles for the activities gallery.
 *
 * Binaries live in GridFS rather than as base64 inside the document (the
 * pattern used by /team, /campaigns, /programs). A base64 data URI inflates the
 * payload by ~33% and has to fit inside MongoDB's 16 MB per-document BSON
 * limit — workable for a small avatar, impossible for video. GridFS chunks the
 * file instead, so it handles large uploads and can be streamed back in byte
 * ranges, which is what lets the player seek.
 */

export const MEDIA_COLLECTION = "media";
export const MEDIA_BUCKET = "media";

export async function getMediaDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB);
}

export async function getMediaBucket(): Promise<GridFSBucket> {
  const db = await getMediaDb();
  return new GridFSBucket(db, { bucketName: MEDIA_BUCKET });
}

/** Shape of a document in the `media` metadata collection. */
export type MediaDoc = {
  type: "image" | "video";
  title: string;
  contentType: string;
  size: number;
  /** _id of the GridFS file holding the bytes. */
  fileId: import("mongodb").ObjectId;
  createdAt: Date;
};
