"use client";

import Image from "next/image";
import { FaGooglePay, FaPlay } from "react-icons/fa";
import { CreditCard, ArrowRight, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import Script from "next/script";
import DonateDialog from "./DonateDialog";
import ActivitiesModal from "./ActivitiesModal";
import { toNumber } from "../../lib/campaign";
import "./hero-animations.css";

interface HeroData {
  heading: string;
  headline: string;
  passage: string;
  amountRaised?: number | string;
  amount: number | string;
  unitCost?: number | string;
  image?: string;
}

/* ------------------ Circular Text Play Button ------------------ */
function CircularTextPlay({ onClick }: { onClick: () => void }) {
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const interval = setInterval(() => setRotation((r) => r + 1), 30);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative w-24 h-24 shrink-0">
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full absolute"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <defs>
          <path
            id="circlePath"
            d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0"
          />
        </defs>
        <text fill="rgba(255,255,255,0.9)" fontSize="19" fontWeight="bold" letterSpacing="3">
          <textPath href="#circlePath" startOffset="50%" textAnchor="middle">
            ● SEE OUR ACTIVITIES ● SEE OUR ACTIVITIES ●
          </textPath>
        </text>
      </svg>

      <button
        onClick={onClick}
        aria-label="See our activities"
        className="absolute inset-0 m-auto w-12 h-12 rounded-full glass-dark flex items-center justify-center hover:scale-110 transition-transform"
      >
        <FaPlay className="w-4 h-4 ml-0.5 text-white" />
      </button>
    </div>
  );
}

/* ------------------ Hero Section ------------------ */
export default function Hero() {
  const [heroData, setHeroData] = useState<HeroData | null>(null);
  /** null = dialog closed; "" = all methods (UPI/Cards/Netbanking); otherwise preselected method */
  const [donateMethod, setDonateMethod] = useState<string | null>(null);
  const [activitiesOpen, setActivitiesOpen] = useState(false);

  useEffect(() => {
    const fetchHeroData = async () => {
      try {
        const res = await fetch("/api/hero", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load hero data");
        const data = await res.json();
        setHeroData(data);
      } catch (err) {
        console.error("❌ Error fetching hero data:", err);
      }
    };
    fetchHeroData();
  }, []);

  const goal = toNumber(heroData?.amount) ?? 200000;
  const raised = toNumber(heroData?.amountRaised) ?? 120000;
  const unitCost = toNumber(heroData?.unitCost);
  const percentage = goal > 0 ? Math.min((raised / goal) * 100, 100) : 0;

  return (
    <section className="relative overflow-hidden text-white">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />

      {/* Gradient mesh background */}
      <div
        className="absolute inset-0 -z-20 animate-gradient"
        style={{ background: "var(--gradient-hero)" }}
      />
      {/* Map texture overlay */}
      <div className="absolute inset-0 -z-10">
        <Image
          src="/images/map.png"
          alt=""
          fill
          sizes="100vw"
          aria-hidden="true"
          className="object-cover opacity-[0.08] mix-blend-luminosity"
        />
      </div>
      {/* Decorative blobs */}
      <span className="blob blob-accent w-[26rem] h-[26rem] -top-32 -right-24" />
      <span className="blob blob-brand w-[22rem] h-[22rem] bottom-[-8rem] left-[-6rem]" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-2 gap-14 items-center">
        {/* Left */}
        <div className="text-center lg:text-left animate-fade-in">
          <span className="inline-flex items-center gap-2 rounded-full glass-dark px-4 py-1.5 text-xs font-semibold tracking-[0.14em] uppercase text-white/90">
            <span className="w-2 h-2 rounded-full bg-accent-300 animate-pulse-ring" />
            Registered Charitable Trust · Kerala
          </span>

          <h1 className="mt-6 font-display text-4xl md:text-5xl lg:text-[3.75rem] font-extrabold leading-[1.05]">
            Let&apos;s Spread Happiness
            <br />
            By{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent-300 to-accent-100">
              Giving
            </span>{" "}
            From
            <br />
            The Heart
          </h1>

          <p className="mt-6 max-w-md mx-auto lg:mx-0 text-white/80 text-lg leading-relaxed">
            Empowering differently-abled individuals and vulnerable families in
            Thiruvananthapuram with mobility, relief, and 80G tax-exempt giving.
          </p>

          <div className="mt-9 flex items-center justify-center lg:justify-start gap-6">
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById("about");
                if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="btn bg-white text-brand-700 shadow-lg hover:-translate-y-0.5 hover:shadow-xl"
            >
              Get Started
            </a>
            <CircularTextPlay onClick={() => setActivitiesOpen(true)} />
          </div>
        </div>

        {/* Right Card */}
        <div className="flex justify-center lg:justify-end animate-slide-up">
          <div className="glass-strong rounded-[1.75rem] p-8 max-w-md w-full relative">
            <div className="relative z-10">
              <span className="inline-block text-white text-xs font-bold tracking-wide uppercase px-4 py-1.5 rounded-full mb-4 shadow-sm bg-gradient-to-r from-accent-500 to-accent-600">
                {heroData?.heading || "Mission NMMS"}
              </span>

              <h2 className="font-display text-2xl font-bold text-ink mb-3 leading-snug">
                {heroData?.headline ||
                  "Freedom of Movement for the Differently Abled"}
              </h2>

              <p className="text-slate-600 text-sm mb-5 leading-relaxed">
                {heroData?.passage ||
                  "We provide NeoMotion Mobility Scooters to differently-abled individuals in Kerala, restoring independence and livelihood."}
              </p>

              {/* Progress bar */}
              <div className="mb-4 bg-white/75 rounded-2xl p-4 ring-1 ring-black/5">
                <div className="h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-2.5 rounded-full bg-gradient-to-r from-accent-400 to-accent-600 transition-all duration-700 ease-out"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-sm mt-2.5">
                  <span className="font-semibold text-ink tabular-nums">
                    ₹{raised.toLocaleString("en-IN")} Raised
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    ₹{goal.toLocaleString("en-IN")} Goal
                  </span>
                </div>

                {/* Unit cost & 80G micro-breakdown */}
                <div className="mt-3 pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-medium">
                    {unitCost !== null
                      ? `1 NeoMotion Scooter: ₹${unitCost.toLocaleString("en-IN")}`
                      : "Full unit sponsorship & fitting"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-accent-700 font-semibold shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    80G Receipt
                  </span>
                </div>
              </div>

              {/* Donate — opens the amount & 80G dialog */}
              <button
                onClick={() => setDonateMethod("")}
                className="btn btn-primary w-full"
              >
                Donate Now
              </button>

              <div className="grid grid-cols-2 gap-3 mt-3.5">
                <button
                  onClick={() => setDonateMethod("upi")}
                  aria-label="Donate with UPI (Google Pay, PhonePe)"
                  className="rounded-xl py-2.5 px-3 flex justify-center items-center gap-2 transition bg-white/85 border border-white/70 shadow-sm hover:bg-white hover:-translate-y-0.5 text-ink text-xs font-semibold"
                >
                  <FaGooglePay className="text-2xl text-brand-700" />
                  <span>UPI</span>
                </button>

                <button
                  onClick={() => setDonateMethod("card")}
                  aria-label="Donate with Debit or Credit Card"
                  className="rounded-xl py-2.5 px-3 flex justify-center items-center gap-2 transition bg-white/85 border border-white/70 shadow-sm hover:bg-white hover:-translate-y-0.5 text-ink text-xs font-semibold"
                >
                  <CreditCard className="w-4 h-4 text-accent-600" />
                  <span>Cards / Netbank</span>
                </button>
              </div>

              <a
                href="#mission-impact"
                className="mt-4 inline-flex items-center justify-center w-full gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900 transition-colors"
              >
                View past scooter handovers &amp; unit breakdown
                <ArrowRight className="w-3.5 h-3.5" />
              </a>

              <span className="absolute -right-8 -top-8 bg-gradient-to-br from-accent-400 to-accent-600 rounded-full p-4 shadow-xl border-4 border-white/80 flex items-center justify-center animate-float">
                <Image
                  src="/images/charity.png"
                  alt="Charity Icon"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom wave into next section */}
      <svg
        className="relative block w-full text-canvas"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="currentColor"
          d="M0,48 C240,80 480,80 720,56 C960,32 1200,16 1440,40 L1440,80 L0,80 Z"
        />
      </svg>

      <DonateDialog
        open={donateMethod !== null}
        onClose={() => setDonateMethod(null)}
        campaignName={heroData?.heading || "Mission NMMS"}
        method={donateMethod || undefined}
      />

      {activitiesOpen && <ActivitiesModal onClose={() => setActivitiesOpen(false)} />}
    </section>
  );
}
