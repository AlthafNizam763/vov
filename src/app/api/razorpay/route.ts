import Razorpay from "razorpay";
import { NextResponse } from "next/server";
import { MIN_DONATION, MAX_DONATION, parseDonationAmount } from "../../../lib/donation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      amount?: unknown;
      donorName?: unknown;
      donorEmail?: unknown;
      donorPhone?: unknown;
      donorPan?: unknown;
      campaignName?: unknown;
    } | null;

    const amount = parseDonationAmount(body?.amount);
    if (amount === null) {
      return NextResponse.json(
        {
          error: `Please enter a donation amount between ₹${MIN_DONATION} and ₹${MAX_DONATION.toLocaleString(
            "en-IN"
          )}.`,
        },
        { status: 400 }
      );
    }

    const clean = (v: unknown, max = 120) =>
      typeof v === "string" ? v.trim().slice(0, max) : "";

    const razorpay = new Razorpay({
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const options = {
      amount: Math.round(amount * 100), // Razorpay expects paise
      currency: "INR",
      receipt: `vov_${Date.now()}`,
      notes: {
        campaign: clean(body?.campaignName) || "General Donation",
        donor_name: clean(body?.donorName),
        donor_email: clean(body?.donorEmail),
        donor_phone: clean(body?.donorPhone, 20),
        donor_pan: clean(body?.donorPan, 20).toUpperCase(),
      },
    };

    const order = await razorpay.orders.create(options);
    return NextResponse.json(order);
  } catch (error) {
    console.error("Error creating Razorpay order:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
