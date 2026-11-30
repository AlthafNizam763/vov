"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AiFillHeart } from "react-icons/ai";
import {
  CheckCircle2,
  Images,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Reveal from "./Reveal";
import DonateDialog from "./DonateDialog";
import ActivitiesModal from "./ActivitiesModal";
import { mediaSrc, type MediaItem } from "../../lib/media";
import { toNumber } from "../../lib/campaign";

interface HeroMeta {
  heading?: string;
  amount?: number | string;
  amountRaised?: number | string;
  unitCost?: number | string;
}

const SPONSORSHIP_COMPONENTS = [
  "NeoMotion customized wheelchair & motorized NeoBolt attachment",
  "On-ground beneficiary assessment, ergonomic fitting & handover in Kerala",
  "Post-handover orientation & 80G tax-exemption receipt for the sponsor",
];

export default function MissionImpact() {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [heroMeta, setHeroMeta] = useState<HeroMeta | null>(null);
  const [donateOpen, setDonateOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetch("/api/media", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch("/api/hero", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([mediaItems, hero]) => {
      if (cancelled) return;
      if (Array.isArray(mediaItems)) setMedia(mediaItems.slice(0, 4));
      if (hero) setHeroMeta(hero);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const unitCost = toNumber(heroMeta?.unitCost);

  return (
    <section id="mission-impact" className="relative bg-white py-24 overflow-hidden">
      <span className="blob blob-accent w-96 h-96 -top-12 -right-20 opacity-20" />
      <span className="blob blob-brand w-80 h-80 bottom-0 -left-20 opacity-20" />

      <div className="relative max-w-6xl mx-auto px-6">
        <Reveal>
          <div className="max-w-2xl mb-12">
            <span className="eyebrow">Mission NMMS · Proof of Impact</span>
            <h2 className="section-title text-3xl md:text-[2.5rem] mt-4">
              NeoMotion Mobility Scooter{" "}
              <span className="text-gradient">Handovers</span>
            </h2>
            <p className="text-slate-600 mt-3 leading-relaxed">
              Every Mission NMMS contribution directly funds outdoor mobility for
              differently-abled beneficiaries across Thiruvananthapuram and Kerala.
            </p>
          </div>
        </Reveal>

        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Left: Featured Handover Photo + Live Media Strip */}
          <Reveal className="lg:col-span-7 space-y-4">
            <div className="relative rounded-[1.75rem] overflow-hidden shadow-xl ring-1 ring-black/5 bg-slate-100">
              <Image
                src="/images/mobility.jpg"
                alt="NeoMotion Mobility Scooter handover ceremony in Thiruvananthapuram by Voice of the Voiceless"
                width={960}
                height={540}
                className="w-full h-72 sm:h-96 object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-6 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-500/90 px-3 py-1 text-xs font-semibold mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  Verified Handover · Thiruvananthapuram
                </span>
                <p className="font-display font-bold text-lg sm:text-xl leading-snug">
                  Community-funded NeoMotion Mobility Scooter distribution led by
                  Voice of the Voiceless trustees &amp; volunteers.
                </p>
              </div>
            </div>

            {/* Additional handover photos / video testimonials from Activities Media */}
            {media.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {media.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => setGalleryOpen(true)}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 ring-1 ring-black/5 shadow-sm hover:shadow-md transition"
                    aria-label={`Open ${item.title}`}
                  >
                    {item.type === "image" ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- streamed from /api/media */
                      <img
                        src={mediaSrc(item._id)}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <>
                        <video
                          src={mediaSrc(item._id)}
                          preload="metadata"
                          muted
                          playsInline
                          className="w-full h-full object-cover opacity-90"
                        />
                        <span className="absolute inset-0 grid place-items-center bg-ink/30">
                          <span className="w-9 h-9 rounded-full bg-white/90 text-brand-700 grid place-items-center shadow">
                            <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
                          </span>
                        </span>
                      </>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 py-2 text-left">
                      <span className="block truncate text-[11px] font-semibold text-white">
                        {item.title}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="btn btn-outline w-full sm:w-auto"
            >
              <Images className="w-4 h-4" />
              Open Full Photo &amp; Video Gallery
            </button>
          </Reveal>

          {/* Right: Unit Cost Breakdown & Sponsorship Card */}
          <Reveal delay={0.1} className="lg:col-span-5">
            <div className="rounded-[1.75rem] bg-canvas border border-slate-200/80 p-7 shadow-sm space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
                  Unit Sponsorship Breakdown
                </span>
                <h3 className="font-display font-bold text-2xl text-ink mt-1.5">
                  Sponsor One NeoMotion Scooter
                </h3>
                {unitCost !== null ? (
                  <div className="mt-3 inline-flex items-baseline gap-2 rounded-2xl bg-white px-4 py-2.5 ring-1 ring-black/5 shadow-sm">
                    <span className="font-display text-2xl font-extrabold text-gradient-accent tabular-nums">
                      ₹{unitCost.toLocaleString("en-IN")}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      per complete mobility unit
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    Co-fund any amount toward our ₹2,00,000 batch target or sponsor
                    a complete NeoMotion unit for an identified beneficiary.
                  </p>
                )}
              </div>

              <ul className="space-y-3">
                {SPONSORSHIP_COMPONENTS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="w-5 h-5 text-accent-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* <div className="rounded-2xl bg-white p-4 border border-black/5 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  Supports UPI, Credit/Debit Cards, and Netbanking via Razorpay with
                  instant downloadable 80G tax-exemption receipt generation.
                </p>
              </div> */}

              <button
                type="button"
                onClick={() => setDonateOpen(true)}
                className="btn btn-primary w-full"
              >
                Donate to Mission NMMS <AiFillHeart className="text-white" />
              </button>
            </div>
          </Reveal>
        </div>
      </div>

      <DonateDialog
        open={donateOpen}
        onClose={() => setDonateOpen(false)}
        campaignName="Mission NMMS — NeoMotion Mobility Scooter"
        defaultAmount={unitCost ?? 2500}
      />

      {galleryOpen && <ActivitiesModal onClose={() => setGalleryOpen(false)} />}
    </section>
  );
}
