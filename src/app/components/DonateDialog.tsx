"use client";

import { useEffect, useState } from "react";
import { X, HeartHandshake, CheckCircle2, Printer, ShieldCheck } from "lucide-react";
import { showDonationSuccess, showPaymentError } from "./paymentFeedback";
import { validateDonationAmount } from "../../lib/donation";
import type { ReceiptPayload } from "../api/razorpay/verify/route";

/* ------------------ Razorpay types ------------------ */
interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  handler: (response: RazorpayResponse) => void;
  theme: { color: string };
  method?: Record<string, boolean>;
}

interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  error?: string;
}

const QUICK_AMOUNTS = [500, 1000, 2500, 5000];
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export type DonateDialogProps = {
  open: boolean;
  onClose: () => void;
  /** Campaign / context name shown on the Razorpay checkout. */
  campaignName?: string;
  /** Pre-fills the amount field when the dialog opens. */
  defaultAmount?: number;
  /** Restrict checkout to a single Razorpay method (e.g. "upi", "card"). */
  method?: string;
};

function printReceipt(receipt: ReceiptPayload) {
  const win = window.open("", "_blank", "width=780,height=900");
  if (!win) return;

  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const formattedDate = new Date(receipt.issuedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>80G Donation Receipt - ${esc(receipt.receiptNumber)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f1e2e; margin: 36px; line-height: 1.5; }
    .card { border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 28px; max-width: 680px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0b9163; padding-bottom: 16px; margin-bottom: 20px; }
    h1 { font-size: 20px; margin: 0 0 4px; color: #1b4776; }
    .sub { font-size: 12px; color: #475569; margin: 0; }
    .badge { background: #e9fbf3; color: #0b5d43; font-weight: 700; font-size: 12px; padding: 6px 12px; border-radius: 999px; border: 1px solid #96ebc7; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
    td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; }
    td.label { color: #64748b; width: 42%; font-weight: 600; }
    td.val { color: #0f1e2e; font-weight: 600; }
    .amount-box { background: #f3f7fb; border-radius: 10px; padding: 14px 18px; margin: 16px 0; display: flex; justify-content: space-between; align-items: center; }
    .amount-val { font-size: 22px; font-weight: 800; color: #0b9163; }
    .footer { margin-top: 22px; font-size: 12px; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 14px; }
    @media print { body { margin: 12px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <h1>Voice of the Voiceless</h1>
        <p class="sub">TC 53/1542, Vattavila, Vellayani, Nemom (PO), Thiruvananthapuram, Kerala - 695020</p>
        <p class="sub">Email: info@voiceofthevoiceless.co.in | Web: www.voiceofthevoiceless.co.in</p>
      </div>
      <span class="badge">80G DONATION RECEIPT</span>
    </div>
    <table>
      <tr><td class="label">Receipt Number</td><td class="val">${esc(receipt.receiptNumber)}</td></tr>
      <tr><td class="label">Date of Issue</td><td class="val">${esc(formattedDate)}</td></tr>
      <tr><td class="label">Donor Name</td><td class="val">${esc(receipt.donorName)}</td></tr>
      ${receipt.donorEmail ? `<tr><td class="label">Donor Email</td><td class="val">${esc(receipt.donorEmail)}</td></tr>` : ""}
      ${receipt.donorPhone ? `<tr><td class="label">Donor Phone</td><td class="val">${esc(receipt.donorPhone)}</td></tr>` : ""}
      ${receipt.donorPan ? `<tr><td class="label">Donor PAN</td><td class="val">${esc(receipt.donorPan)}</td></tr>` : ""}
      <tr><td class="label">Campaign / Purpose</td><td class="val">${esc(receipt.campaignName)}</td></tr>
      <tr><td class="label">Razorpay Payment ID</td><td class="val">${esc(receipt.paymentId)}</td></tr>
    </table>
    <div class="amount-box">
      <span style="font-weight:700;">Contribution Received</span>
      <span class="amount-val">₹${receipt.amount.toLocaleString("en-IN")}</span>
    </div>
    <div class="footer">
      <p style="margin:0 0 4px;">
        <strong>Statutory Details:</strong>
        ${receipt.ngo80G ? `80G URN: ${esc(receipt.ngo80G)}` : "80G Registration details available via csr@voiceofthevoiceless.co.in"}
        ${receipt.ngo12A ? ` · 12A URN: ${esc(receipt.ngo12A)}` : ""}
        ${receipt.ngoPan ? ` · Trust PAN: ${esc(receipt.ngoPan)}` : ""}
      </p>
      <p style="margin:0;">This is an electronically generated receipt for your verified online contribution via Razorpay.</p>
    </div>
  </div>
  <div class="no-print" style="text-align:center;margin-top:20px;">
    <button onclick="window.print()" style="padding:10px 20px;border-radius:999px;border:0;background:#1f7fd6;color:#fff;font-weight:600;cursor:pointer;">Print / Save as PDF</button>
  </div>
</body>
</html>`);
  win.document.close();
}

export default function DonateDialog({
  open,
  onClose,
  campaignName,
  defaultAmount,
  method,
}: DonateDialogProps) {
  const [amount, setAmount] = useState("");
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorPhone, setDonorPhone] = useState("");
  const [donorPan, setDonorPan] = useState("");
  const [want80G, setWant80G] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);

  useEffect(() => {
    if (open) {
      setAmount(defaultAmount ? String(defaultAmount) : "");
      setError(null);
      setLoading(false);
      setReceipt(null);
    }
  }, [open, defaultAmount]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleAmountChange = (value: string) => {
    if (value !== "" && !/^\d*\.?\d*$/.test(value)) return;
    setAmount(value);
    if (error) setError(null);
  };

  const handleDonate = async () => {
    const validationError = validateDonationAmount(amount);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (want80G) {
      if (!donorName.trim()) {
        setError("Please enter your full name for the 80G receipt.");
        return;
      }
      if (!/\S+@\S+\.\S+/.test(donorEmail.trim())) {
        setError("Please enter a valid email address for the 80G receipt.");
        return;
      }
      const panUpper = donorPan.trim().toUpperCase();
      if (panUpper && !PAN_REGEX.test(panUpper)) {
        setError("Enter a valid 10-character PAN (e.g. ABCDE1234F) or leave it blank.");
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch("/api/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          donorName,
          donorEmail,
          donorPhone,
          donorPan: donorPan.trim().toUpperCase(),
          campaignName,
        }),
      });

      const order: RazorpayOrder = await res.json();

      if (!res.ok || !order.id) {
        showPaymentError(order.error || "We couldn't start the payment. Please try again.");
        setLoading(false);
        return;
      }

      const options: RazorpayOptions = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
        amount: order.amount,
        currency: order.currency,
        name: "Voice of the Voiceless",
        description: campaignName ? `Donation — ${campaignName}` : "Donation",
        order_id: order.id,
        prefill: {
          name: donorName.trim() || undefined,
          email: donorEmail.trim() || undefined,
          contact: donorPhone.trim() || undefined,
        },
        notes: {
          campaign: campaignName || "General Donation",
          pan: donorPan.trim().toUpperCase(),
        },
        handler: async (response: RazorpayResponse) => {
          showDonationSuccess({
            paymentId: response.razorpay_payment_id,
            message: campaignName
              ? `Thank you for supporting “${campaignName}” with ₹${Number(
                  amount
                ).toLocaleString("en-IN")}.`
              : `Thank you — your ₹${Number(amount).toLocaleString(
                  "en-IN"
                )} donation changes lives.`,
          });

          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                amount: Number(amount),
                donorName: donorName.trim() || "Supporter",
                donorEmail: donorEmail.trim(),
                donorPhone: donorPhone.trim(),
                donorPan: donorPan.trim().toUpperCase(),
                campaignName: campaignName || "General Donation",
              }),
            });
            if (verifyRes.ok) {
              const verifiedReceipt: ReceiptPayload = await verifyRes.json();
              setReceipt(verifiedReceipt);
              return;
            }
          } catch (verifyErr) {
            console.warn("Receipt generation fallback:", verifyErr);
          }
          onClose();
        },
        theme: { color: "#12b07a" },
        ...(method ? { method: { [method]: true } } : {}),
      };

      const RazorpayConstructor = (
        window as unknown as {
          Razorpay: new (options: RazorpayOptions) => { open: () => void };
        }
      ).Razorpay;

      if (!RazorpayConstructor) {
        showPaymentError("Payment gateway is still loading. Please try again in a moment.");
        setLoading(false);
        return;
      }

      const razor = new RazorpayConstructor(options);
      razor.open();
      setLoading(false);
    } catch (err) {
      console.error("Error starting payment:", err);
      showPaymentError("Your payment could not be processed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donate-dialog-title"
    >
      <div
        className="fixed inset-0 bg-ink/50 backdrop-blur-sm animate-overlay-in"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md glass-strong rounded-[1.5rem] shadow-2xl p-6 sm:p-7 my-4 animate-panel-in">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 grid place-items-center w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-black/5 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {receipt ? (
          <div className="space-y-4">
            <span className="grid place-items-center w-12 h-12 rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-white shadow-md">
              <CheckCircle2 className="w-6 h-6" />
            </span>
            <div>
              <h2
                id="donate-dialog-title"
                className="font-display font-bold text-xl text-ink"
              >
                80G Donation Receipt Ready
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Thank you, {receipt.donorName}. Your payment has been verified.
              </p>
            </div>

            <div className="rounded-2xl bg-white/85 border border-black/5 p-4 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No.</span>
                <span className="font-mono font-bold text-ink">{receipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-accent-700">
                  ₹{receipt.amount.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment ID</span>
                <span className="font-mono text-xs text-slate-700">{receipt.paymentId}</span>
              </div>
              {receipt.donorPan && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Donor PAN</span>
                  <span className="font-mono font-semibold text-ink">{receipt.donorPan}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => printReceipt(receipt)}
                className="btn btn-primary flex-1"
              >
                <Printer className="w-4 h-4" />
                Download / Print 80G
              </button>
              <button type="button" onClick={onClose} className="btn btn-outline">
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <span className="grid place-items-center w-12 h-12 rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-white shadow-md mb-4">
              <HeartHandshake className="w-6 h-6" />
            </span>

            <h2
              id="donate-dialog-title"
              className="font-display font-bold text-xl text-ink leading-snug"
            >
              {campaignName ? `Support ${campaignName}` : "Make a Donation"}
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 mb-4">
              Every contribution counts. Pay securely via UPI, Cards, or Netbanking.
            </p>

            {/* Quick-pick amounts */}
            <div className="flex flex-wrap gap-2 mb-4">
              {QUICK_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleAmountChange(String(value))}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border transition ${
                    amount === String(value)
                      ? "bg-gradient-to-r from-accent-500 to-accent-600 text-white border-transparent shadow-sm"
                      : "bg-white/70 text-slate-600 border-black/10 hover:border-accent-400 hover:text-accent-700"
                  }`}
                >
                  ₹{value.toLocaleString("en-IN")}
                </button>
              ))}
            </div>

            {/* Custom amount */}
            <label htmlFor="donation-amount" className="dash-label">
              Donation amount (₹)
            </label>
            <div className="relative mb-3">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-semibold pointer-events-none">
                ₹
              </span>
              <input
                id="donation-amount"
                type="text"
                inputMode="decimal"
                autoFocus
                value={amount}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="Enter amount"
                aria-invalid={!!error}
                className={`dash-input pl-9 ${error ? "has-error" : ""}`}
              />
            </div>

            {/* 80G Donor details toggle */}
            <label className="flex items-center gap-2 text-xs font-semibold text-brand-800 bg-brand-50/80 border border-brand-200/60 rounded-xl px-3 py-2 mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={want80G}
                onChange={(e) => setWant80G(e.target.checked)}
                className="accent-accent-600 w-4 h-4"
              />
              <ShieldCheck className="w-4 h-4 text-accent-600 shrink-0" />
              <span>Generate instant 80G Tax Exemption Receipt</span>
            </label>

            {want80G && (
              <div className="space-y-2.5 mb-2">
                <input
                  type="text"
                  placeholder="Full Name (for 80G receipt)"
                  value={donorName}
                  onChange={(e) => {
                    setDonorName(e.target.value);
                    if (error) setError(null);
                  }}
                  className="dash-input"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    placeholder="Email address"
                    value={donorEmail}
                    onChange={(e) => {
                      setDonorEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    className="dash-input"
                  />
                  <input
                    type="tel"
                    placeholder="Phone (optional)"
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(e.target.value)}
                    className="dash-input"
                  />
                </div>
                <input
                  type="text"
                  placeholder="PAN Number (optional for 80G filing)"
                  value={donorPan}
                  onChange={(e) => {
                    setDonorPan(e.target.value.toUpperCase());
                    if (error) setError(null);
                  }}
                  maxLength={10}
                  className="dash-input uppercase"
                />
              </div>
            )}

            {error && (
              <p id="donation-amount-error" role="alert" className="text-sm text-red-600 mt-2">
                {error}
              </p>
            )}

            <button
              onClick={handleDonate}
              disabled={loading}
              className="btn btn-primary w-full mt-4"
            >
              {loading ? "Processing..." : "Proceed to Pay (UPI / Cards)"}
            </button>

            <p className="text-xs text-slate-500 text-center mt-3">
              Secure payment powered by Razorpay · 80G eligible charitable trust.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
