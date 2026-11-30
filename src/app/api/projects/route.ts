import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { requireContentEditor } from "../../../lib/session-server";
import {
  getProjectsBucket,
  getProjectsDb,
  ensureCoreProjectsSeeded,
  docToCoreProject,
  PROJECTS_COLLECTION,
  type CoreProjectDoc,
} from "../../../lib/projects-server";
import { CORE_PROJECTS } from "../../../lib/projects";
import { MAX_IMAGE_BYTES, validateMediaFile } from "../../../lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function uploadProjectImage(file: File): Promise<{ fileId: ObjectId; url: string }> {
  const bucket = await getProjectsBucket();
  const upload = bucket.openUploadStream(file.name, {
    contentType: file.type || "application/octet-stream",
  });
  await pipeline(
    Readable.fromWeb(file.stream() as Parameters<typeof Readable.fromWeb>[0]),
    upload
  );
  const fileId = upload.id as ObjectId;
  return { fileId, url: `/api/projects/image/${fileId}` };
}

export async function GET() {
  try {
    const db = await getProjectsDb();
    await ensureCoreProjectsSeeded(db);

    const docs = await db
      .collection<CoreProjectDoc>(PROJECTS_COLLECTION)
      .find({})
      .sort({ order: 1, createdAt: 1 })
      .toArray();

    return NextResponse.json(docs.map(docToCoreProject));
  } catch (err) {
    console.error("❌ GET /projects failed, serving defaults:", err);
    return NextResponse.json(CORE_PROJECTS);
  }
}

export async function POST(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const db = await getProjectsDb();
    await ensureCoreProjectsSeeded(db);
    const col = db.collection<CoreProjectDoc>(PROJECTS_COLLECTION);

    const contentType = req.headers.get("content-type") || "";
    let title = "";
    let category = "";
    let subtitle = "";
    let description = "";
    let coordinators = "";
    let accent: "brand" | "accent" = "accent";
    let image: string | undefined;
    let imageFileId: ObjectId | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();

      if (formData.get("restoreDefaults") === "true") {
        // Handled cleanly below
        const now = new Date();
        await col.deleteMany({});
        await col.insertMany(
          CORE_PROJECTS.map((p, i) => ({
            slug: p.id,
            number: p.number,
            title: p.title,
            category: p.category,
            subtitle: p.subtitle,
            description: p.description,
            coordinators: p.coordinators,
            image: p.image,
            accent: p.accent,
            order: i,
            createdAt: now,
            updatedAt: now,
          }))
        );
        const restored = await col.find({}).sort({ order: 1 }).toArray();
        return NextResponse.json(restored.map(docToCoreProject));
      }

      title = ((formData.get("title") as string) || "").trim();
      category = ((formData.get("category") as string) || "").trim();
      subtitle = ((formData.get("subtitle") as string) || "").trim();
      description = ((formData.get("description") as string) || "").trim();
      coordinators = ((formData.get("coordinators") as string) || "").trim();
      accent = formData.get("accent") === "brand" ? "brand" : "accent";

      const file = formData.get("image") as File | null;
      if (file && file.size > 0) {
        const invalid = validateMediaFile("image", file);
        if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json({ error: "Image is too large." }, { status: 400 });
        }
        const uploaded = await uploadProjectImage(file);
        image = uploaded.url;
        imageFileId = uploaded.fileId;
      }
    } else {
      const body = await req.json().catch(() => ({}));
      if (body?.restoreDefaults === true) {
        const now = new Date();
        await col.deleteMany({});
        await col.insertMany(
          CORE_PROJECTS.map((p, i) => ({
            slug: p.id,
            number: p.number,
            title: p.title,
            category: p.category,
            subtitle: p.subtitle,
            description: p.description,
            coordinators: p.coordinators,
            image: p.image,
            accent: p.accent,
            order: i,
            createdAt: now,
            updatedAt: now,
          }))
        );
        const restored = await col.find({}).sort({ order: 1 }).toArray();
        return NextResponse.json(restored.map(docToCoreProject));
      }

      title = (body?.title || "").trim();
      category = (body?.category || "").trim();
      subtitle = (body?.subtitle || "").trim();
      description = (body?.description || "").trim();
      coordinators = (body?.coordinators || "").trim();
      accent = body?.accent === "brand" ? "brand" : "accent";
      if (typeof body?.image === "string" && body.image.trim()) {
        image = body.image.trim();
      }
    }

    if (!title) {
      return NextResponse.json({ error: "Project title is required." }, { status: 400 });
    }

    const last = await col.findOne({}, { sort: { order: -1 } });
    const order = (last?.order ?? -1) + 1;
    const now = new Date();

    const doc: CoreProjectDoc = {
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `project-${Date.now()}`,
      number: String(order + 1).padStart(2, "0"),
      title,
      category: category || "Community Initiative",
      subtitle,
      description,
      coordinators,
      image,
      imageFileId,
      accent,
      order,
      createdAt: now,
      updatedAt: now,
    };

    const result = await col.insertOne(doc);
    return NextResponse.json(
      docToCoreProject({ ...doc, _id: result.insertedId }, order),
      { status: 201 }
    );
  } catch (err) {
    console.error("❌ POST /projects failed:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const db = await getProjectsDb();
    await ensureCoreProjectsSeeded(db);
    const col = db.collection<CoreProjectDoc>(PROJECTS_COLLECTION);

    const contentType = req.headers.get("content-type") || "";

    // Reordering: application/json { order: string[] }
    if (!contentType.includes("multipart/form-data")) {
      const body = await req.json().catch(() => null);
      if (Array.isArray(body?.order)) {
        const ids = body.order.filter((x: unknown): x is string => typeof x === "string" && ObjectId.isValid(x));
        await Promise.all(
          ids.map((id: string, i: number) =>
            col.updateOne(
              { _id: new ObjectId(id) },
              { $set: { order: i, number: String(i + 1).padStart(2, "0"), updatedAt: new Date() } }
            )
          )
        );
        const docs = await col.find({}).sort({ order: 1, createdAt: 1 }).toArray();
        return NextResponse.json(docs.map(docToCoreProject));
      }

      const id = body?.id;
      if (!id || !ObjectId.isValid(id)) {
        return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
      }
      const title = (body?.title || "").trim();
      if (!title) {
        return NextResponse.json({ error: "Project title is required." }, { status: 400 });
      }

      await col.updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            title,
            category: (body?.category || "").trim(),
            subtitle: (body?.subtitle || "").trim(),
            description: (body?.description || "").trim(),
            coordinators: (body?.coordinators || "").trim(),
            accent: body?.accent === "brand" ? "brand" : "accent",
            updatedAt: new Date(),
          },
        }
      );

      const docs = await col.find({}).sort({ order: 1, createdAt: 1 }).toArray();
      return NextResponse.json(docs.map(docToCoreProject));
    }

    const formData = await req.formData();
    const id = (formData.get("id") as string) || "";
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
    }

    const existing = await col.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const title = ((formData.get("title") as string) || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Project title is required." }, { status: 400 });
    }

    const updates: Partial<CoreProjectDoc> = {
      title,
      category: ((formData.get("category") as string) || "").trim(),
      subtitle: ((formData.get("subtitle") as string) || "").trim(),
      description: ((formData.get("description") as string) || "").trim(),
      coordinators: ((formData.get("coordinators") as string) || "").trim(),
      accent: formData.get("accent") === "brand" ? "brand" : "accent",
      updatedAt: new Date(),
    };

    const removeImage = formData.get("removeImage") === "true";
    const file = formData.get("image") as File | null;

    if (file && file.size > 0) {
      const invalid = validateMediaFile("image", file);
      if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
      const uploaded = await uploadProjectImage(file);
      updates.image = uploaded.url;
      updates.imageFileId = uploaded.fileId;

      if (existing.imageFileId) {
        const bucket = await getProjectsBucket();
        await bucket.delete(existing.imageFileId).catch(() => {});
      }
    } else if (removeImage) {
      updates.image = "";
      updates.imageFileId = undefined;
      if (existing.imageFileId) {
        const bucket = await getProjectsBucket();
        await bucket.delete(existing.imageFileId).catch(() => {});
      }
    }

    await col.updateOne({ _id: new ObjectId(id) }, { $set: updates });
    const docs = await col.find({}).sort({ order: 1, createdAt: 1 }).toArray();
    return NextResponse.json(docs.map(docToCoreProject));
  } catch (err) {
    console.error("❌ PUT /projects failed:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const denied = await requireContentEditor();
    if (denied) return denied;

    const { id } = await req.json().catch(() => ({ id: undefined }));
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
    }

    const db = await getProjectsDb();
    const col = db.collection<CoreProjectDoc>(PROJECTS_COLLECTION);
    const doc = await col.findOne({ _id: new ObjectId(id) });
    if (!doc) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    await col.deleteOne({ _id: new ObjectId(id) });

    if (doc.imageFileId) {
      const bucket = await getProjectsBucket();
      await bucket.delete(doc.imageFileId).catch(() => {});
    }

    const docs = await col.find({}).sort({ order: 1, createdAt: 1 }).toArray();
    return NextResponse.json({ success: true, projects: docs.map(docToCoreProject) });
  } catch (err) {
    console.error("❌ DELETE /projects failed:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
