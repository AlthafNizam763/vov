import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getProjectsBucket } from "../../../../../lib/projects-server";
import { streamGridFsFile } from "../../../../../lib/gridfs-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid image id" }, { status: 400 });
    }

    const bucket = await getProjectsBucket();
    return streamGridFsFile(req, bucket, new ObjectId(id), {
      filename: `project-${id}`,
    });
  } catch (err) {
    console.error("❌ GET /projects/image/[id] failed:", err);
    return NextResponse.json({ error: "Could not load image" }, { status: 500 });
  }
}
