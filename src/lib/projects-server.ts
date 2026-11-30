import { GridFSBucket, type Db, type ObjectId } from "mongodb";
import clientPromise from "./mongodb";
import { CORE_PROJECTS, type CoreProject } from "./projects";

export const PROJECTS_COLLECTION = "core_projects";
export const PROJECTS_META_COLLECTION = "core_projects_meta";
export const PROJECTS_BUCKET = "projects";

export async function getProjectsDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB);
}

export async function getProjectsBucket(): Promise<GridFSBucket> {
  const db = await getProjectsDb();
  return new GridFSBucket(db, { bucketName: PROJECTS_BUCKET });
}

export type CoreProjectDoc = {
  _id?: ObjectId;
  slug: string;
  number: string;
  title: string;
  category: string;
  subtitle: string;
  description: string;
  coordinators: string;
  image?: string;
  imageFileId?: ObjectId;
  accent: "brand" | "accent";
  order: number;
  createdAt: Date;
  updatedAt?: Date;
};

/**
 * Seed the 5 Core Projects into MongoDB once if the collection has never been
 * initialized, so the Dashboard editor and public site start in sync.
 */
export async function ensureCoreProjectsSeeded(db: Db): Promise<void> {
  const meta = await db
    .collection<{ _id?: ObjectId; initialized: boolean }>(PROJECTS_META_COLLECTION)
    .findOne({ initialized: true });
  if (meta) return;

  const col = db.collection<CoreProjectDoc>(PROJECTS_COLLECTION);
  const count = await col.countDocuments();
  if (count === 0) {
    const now = new Date();
    const docs: CoreProjectDoc[] = CORE_PROJECTS.map((p, index) => ({
      slug: p.id,
      number: p.number,
      title: p.title,
      category: p.category,
      subtitle: p.subtitle,
      description: p.description,
      coordinators: p.coordinators,
      image: p.image,
      accent: p.accent,
      order: index,
      createdAt: now,
      updatedAt: now,
    }));
    await col.insertMany(docs);
  }

  await db
    .collection(PROJECTS_META_COLLECTION)
    .updateOne(
      { initialized: true },
      { $set: { initialized: true, seededAt: new Date() } },
      { upsert: true }
    );
}

export function docToCoreProject(doc: CoreProjectDoc, index: number): CoreProject {
  return {
    id: String(doc._id || doc.slug || `project-${index}`),
    number: String(index + 1).padStart(2, "0"),
    title: doc.title,
    category: doc.category,
    subtitle: doc.subtitle,
    description: doc.description,
    coordinators: doc.coordinators,
    image: doc.image || undefined,
    accent: doc.accent === "brand" ? "brand" : "accent",
  };
}
