"use client";

import React, { useState } from "react";
import Script from "next/script";
import { AiFillHeart } from "react-icons/ai";
import DonateDialog from "./DonateDialog";

export default function Stats() {
  const [donateOpen, setDonateOpen] = useState(false);

  const stats = [
    { label: "Number of Supporters", value: "50+" },
    { label: "Volunteers Worldwide", value: "36+" },
    { label: "We've Helped Raise", value: "68+" },
    { label: "Projects Funded", value: "100+" },
  ];

  return (
    <section id="stats" className="bg-canvas">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />

      {/* CTA card */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="relative z-20 glass-strong rounded-[1.75rem] p-8 md:p-12 shadow-xl overflow-hidden">
          <span className="blob blob-brand w-64 h-64 -top-24 -right-16 opacity-30" />
          <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="md:max-w-2xl">
              <span className="eyebrow">Act Now for Lasting Impact</span>
              <h2 className="section-title text-2xl md:text-[2rem] mt-3">
                Grassroots Solutions for Dignity,
                <br className="hidden md:block" />
                Mobility &amp; <span className="text-gradient-accent">Community Welfare</span>
              </h2>
            </div>

            <button
              onClick={() => setDonateOpen(true)}
              className="btn btn-primary shrink-0"
            >
              Donate Now <AiFillHeart className="text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats band */}
      <div
        className="relative -mt-20 pt-32 pb-16 overflow-hidden"
        style={{ background: "var(--gradient-deep)" }}
      >
        <span className="blob blob-accent w-80 h-80 top-0 right-0 opacity-30" />
        <span className="blob blob-brand w-72 h-72 bottom-0 left-10 opacity-30" />

        <div className="relative max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {stats.map((s) => (
              <div
                key={s.label}
                className="glass-dark rounded-2xl p-6 text-center flex flex-col items-center hover-lift"
              >
                <p className="font-display text-3xl md:text-4xl lg:text-5xl font-extrabold leading-tight text-white">
                  {s.value}
                </p>
                <span className="block w-10 h-1 rounded-full my-3 bg-gradient-to-r from-accent-300 to-accent-500" />
                <p className="text-xs md:text-sm text-white/75 font-medium">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <DonateDialog
        open={donateOpen}
        onClose={() => setDonateOpen(false)}
        defaultAmount={500}
      />
    </section>
  );
}
