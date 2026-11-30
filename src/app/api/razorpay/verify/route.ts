import crypto from "node:crypto";
import { NextResponse } from "next/server";
import clientPromise from "../../../../lib/mongodb";
import {
  COMPLIANCE_COLLECTION,
  type ComplianceDetailsDoc,
} from "../../../../lib/compliance-server";

export const runtime = "nodejs";

export type ReceiptPayload = {
  verified: boolean;
  receiptNumber: string;
  paymentId: string;
  orderId: string;
  issuedAt: string;
  amount: number;
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  donorPan: string;
  campaignName: string;
  ngo80G: string;
  ngo12A: string;
  ngoPan: string;
};

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      razorpay_payment_id?: string;
      razorpay_order_id?: string;
      razorpay_signature?: string;
      amount?: number;
      donorName?: string;
      donorEmail?: string;
      donorPhone?: string;
      donorPan?: string;
      campaignName?: string;
    } | null;

    const paymentId = body?.razorpay_payment_id?.trim() || "";
    const orderId = body?.razorpay_order_id?.trim() || "";
    const signature = body?.razorpay_signature?.trim() || "";

    if (!paymentId || !orderId || !signature) {
      return NextResponse.json(
        { error: "Missing Razorpay payment confirmation fields." },
        { status: 400 }
      );
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return NextResponse.json(
        { error: "Payment verification is not configured on the server." },
        { status: 500 }
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const sigBuffer = Buffer.from(signature, "utf8");
    const expBuffer = Buffer.from(expectedSignature, "utf8");
    const verified =
      sigBuffer.length === expBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expBuffer);

    if (!verified) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const now = new Date();
    const year = now.getFullYear();
    const receiptNumber = `VOV-80G-${year}-${paymentId.slice(-6).toUpperCase()}`;

    const clean = (v: unknown, max = 140) =>
      typeof v === "string" ? v.trim().slice(0, max) : "";

    let ngo80G = "";
    let ngo12A = "";
    let ngoPan = "";

    try {
      const client = await clientPromise;
      const db = client.db(process.env.MONGODB_DB);
      const comp = await db
        .collection<ComplianceDetailsDoc>(COMPLIANCE_COLLECTION)
        .findOne({});
      ngo80G = comp?.urn80G || "";
      ngo12A = comp?.urn12A || "";
      ngoPan = comp?.panNumber || "";

      await db.collection("donations").insertOne({
        receiptNumber,
        paymentId,
        orderId,
        amount: Number(body?.amount) || 0,
        donorName: clean(body?.donorName) || "Supporter",
        donorEmail: clean(body?.donorEmail),
        donorPhone: clean(body?.donorPhone, 20),
        donorPan: clean(body?.donorPan, 20).toUpperCase(),
        campaignName: clean(body?.campaignName) || "General Donation",
        createdAt: now,
      });
    } catch (dbErr) {
      console.warn("⚠️ Donation record DB save skipped:", dbErr);
    }

    const receipt: ReceiptPayload = {
      verified: true,
      receiptNumber,
      paymentId,
      orderId,
      issuedAt: now.toISOString(),
      amount: Number(body?.amount) || 0,
      donorName: clean(body?.donorName) || "Supporter",
      donorEmail: clean(body?.donorEmail),
      donorPhone: clean(body?.donorPhone, 20),
      donorPan: clean(body?.donorPan, 20).toUpperCase(),
      campaignName: clean(body?.campaignName) || "General Donation",
      ngo80G,
      ngo12A,
      ngoPan,
    };

    return NextResponse.json(receipt);
  } catch (err) {
    console.error("❌ POST /razorpay/verify failed:", err);
    return NextResponse.json(
      { error: "Could not verify payment." },
      { status: 500 }
    );
  }
}
