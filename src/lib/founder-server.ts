import { GridFSBucket, type Db, type ObjectId } from "mongodb";
import clientPromise from "./mongodb";
import type { FounderContent } from "./founder";

/**
 * Server-side storage handles for the Founder & Chairman section.
 *
 * Copy lives in a single document in `founder`; image binaries live in their
 * own GridFS bucket with metadata in `founder_images`. GridFS rather than a
 * base64 field (the pattern used by /team and /campaigns) because a portrait
 * photo straight off a phone can exceed MongoDB's 16 MB per-document limit
 * once base64 inflates it by ~33%.
 *
 * The bucket is separate from the activities `media` bucket so founder photos
 * can never surface in the activities gallery, and vice versa.
 */

export const FOUNDER_COLLECTION = "founder";
export const FOUNDER_IMAGES_COLLECTION = "founder_images";
export const FOUNDER_BUCKET = "founder";

export async function getFounderDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB);
}

export async function getFounderBucket(): Promise<GridFSBucket> {
  const db = await getFounderDb();
  return new GridFSBucket(db, { bucketName: FOUNDER_BUCKET });
}

/** The singleton copy document. */
export type FounderContentDoc = FounderContent & { updatedAt: Date };

/** Shape of a document in the `founder_images` metadata collection. */
export type FounderImageDoc = {
  title: string;
  contentType: string;
  size: number;
  /** Position in the slider, ascending. */
  order: number;
  /** _id of the GridFS file holding the bytes. */
  fileId: ObjectId;
  createdAt: Date;
  updatedAt?: Date;
};
