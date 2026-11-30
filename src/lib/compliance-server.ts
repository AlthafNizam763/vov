import { GridFSBucket, type Db, type ObjectId } from "mongodb";
import clientPromise from "./mongodb";
import type { ComplianceDetails, ComplianceDocCategory } from "./compliance";

export const COMPLIANCE_COLLECTION = "compliance";
export const COMPLIANCE_DOCS_COLLECTION = "compliance_docs";
export const COMPLIANCE_BUCKET = "compliance";

export async function getComplianceDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB);
}

export async function getComplianceBucket(): Promise<GridFSBucket> {
  const db = await getComplianceDb();
  return new GridFSBucket(db, { bucketName: COMPLIANCE_BUCKET });
}

export type ComplianceDetailsDoc = ComplianceDetails & { updatedAt: Date };

export type ComplianceFileDoc = {
  title: string;
  category: ComplianceDocCategory;
  fiscalYear: string;
  contentType: string;
  size: number;
  fileId: ObjectId;
  createdAt: Date;
};
