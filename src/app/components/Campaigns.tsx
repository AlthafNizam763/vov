"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination, Autoplay } from "swiper/modules";
import { AiFillHeart } from "react-icons/ai";
import { Info, HeartHandshake, ArrowRight } from "lucide-react";
import DonateDialog from "./DonateDialog";
import CampaignDetailsModal, { type CampaignDetails } from "./CampaignDetailsModal";
import CoreProjectsGrid from "./CoreProjectsGrid";
import { CORE_PROJECTS, type CoreProject } from "../../lib/projects";
import {
  getCampaignGoal,
  getCampaignRaised,
  getProgressPercent,
  getSimulationCap,
  getInitialRaised,
  getNextRaised,
  isSimulationSettled,
  hashSeed,
  TICK_MS,
} from "../../lib/campaign";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

type Campaign = {
  _id?: string;
  title?: string;
  raised?: number | string;
  amount?: number | string;
  passage?: string;
  detail?: string;
  image?: string;
  tag?: string;
};

/** Both the bar and the counter run on this, so they always move together. */
const ANIM_MS = 1800;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function useSimulatedRaised(goal: number, seed: string, realRaised: number) {
  const cap = getSimulationCap(goal);

  const [raised, setRaised] = useState(() =>
    realRaised > 0 ? Math.min(realRaised, cap) : getInitialRaised(goal, hashSeed(seed))
  );

  useEffect(() => {
    if (prefersReducedMotion()) return;
    if (isSimulationSettled(raised, cap)) return;

    const id = setTimeout(() => {
      setRaised((current) => getNextRaised(current, cap, Math.random()));
    }, TICK_MS);

    return () => clearTimeout(id);
  }, [raised, cap]);

  return raised;
}

/* ------------------ Animated progress bar ------------------ */
function DonationProgress({
  goal,
  seed,
  realRaised,
}: {
  goal: number;
  seed: string;
  realRaised: number;
}) {
  const raised = useSimulatedRaised(goal, seed, realRaised);
  const percent = getProgressPercent(raised, goal);
  const [width, setWidth] = useState(0);
  const [display, setDisplay] = useState(0);
  const displayRef = useRef(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setWidth(percent));
    return () => cancelAnimationFrame(frame);
  }, [percent]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      displayRef.current = raised;
      setDisplay(raised);
      return;
    }

    const from = displayRef.current;
    const delta = raised - from;
    if (delta === 0) return;

    let start: number | null = null;
    let frame = 0;

    const tick = (timestamp: number) => {
      if (start === null) start = timestamp;
      const t = Math.min((timestamp - start) / ANIM_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = from + delta * eased;
      displayRef.current = value;
      setDisplay(value);
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [raised]);

  return (
    <>
      <div className="flex justify-between text-sm mb-2">
        <span className="font-semibold text-ink tabular-nums">
          ₹{Math.round(display).toLocaleString("en-IN")}
        </span>
        <span className="text-slate-400 tabular-nums">
          of ₹{goal.toLocaleString("en-IN")}
        </span>
      </div>
      <div
        className="w-full bg-slate-200/70 rounded-full h-2 mb-5 overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(raised)}
        aria-valuemin={0}
        aria-valuemax={Math.round(goal)}
        aria-label="Donation progress"
      >
        <div
          className="bg-gradient-to-r from-accent-400 to-accent-600 h-2 rounded-full"
          style={{
            width: `${width}%`,
            transition: `width ${ANIM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          }}
        />
      </div>
    </>
  );
}

function projectToModalDetails(project: CoreProject): CampaignDetails {
  return {
    title: project.title,
    subtitle: project.subtitle,
    tag: project.category,
    detail: project.description,
    coordinators: project.coordinators,
    image: project.image,
  };
}

export default function Campaigns() {
  const [projects, setProjects] = useState<CoreProject[]>(CORE_PROJECTS);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [donateTarget, setDonateTarget] = useState<{ name?: string } | null>(null);
  const [detailsCampaign, setDetailsCampaign] = useState<CampaignDetails | null>(null);

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) setProjects(data);
      })
      .catch(() => {});

    const fetchCampaigns = async () => {
      try {
        const res = await fetch("/api/campaigns", { cache: "no-store" });
        if (!res.ok) {
          console.warn(`Campaigns fetch returned ${res.status}`);
          setCampaigns([]);
          return;
        }
        const data = await res.json();
        setCampaigns(Array.isArray(data) ? data : []);
      } catch (err) {
        console.warn("Unable to load campaigns:", err);
        setCampaigns([]);
      }
    };
    fetchCampaigns();
  }, []);

  return (
    <section id="campaigns" className="relative bg-canvas py-24 overflow-hidden">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />
      <span className="blob blob-accent w-[24rem] h-[24rem] top-10 -right-24 opacity-30" />
      <span className="blob blob-brand w-80 h-80 bottom-0 -left-20 opacity-30" />

      <div className="relative max-w-7xl mx-auto px-4">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl">
            <span className="eyebrow">Our Projects &amp; Campaigns</span>
            <h2 className="section-title text-3xl md:text-[2.6rem] mt-4">
              Our Core <span className="text-gradient-accent">Projects</span>
            </h2>
            <p className="text-slate-600 mt-3 text-base leading-relaxed">
              Five grassroots initiatives across Thiruvananthapuram and Kerala—led by
              dedicated coordinators, volunteers, and medical advisors.
            </p>
          </div>

          <Link
            href="/projects"
            className="btn btn-outline shrink-0 self-start md:self-auto"
          >
            View Dedicated Projects Page
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Core Projects Grid */}
        <CoreProjectsGrid
          projects={projects}
          onDonate={(p) => setDonateTarget({ name: p.title })}
          onSelectDetails={(p) => setDetailsCampaign(projectToModalDetails(p))}
        />

        {/* Dynamic Active Fundraising Drives from Dashboard (when available) */}
        {campaigns.length > 0 && (
          <div className="mt-20">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="eyebrow">Active Fundraising Drives</span>
                <h3 className="font-display font-bold text-2xl text-ink mt-2">
                  Live Campaign Trackers
                </h3>
              </div>
            </div>

            <Swiper
              modules={[Navigation, Pagination, Autoplay]}
              spaceBetween={28}
              navigation
              pagination={{ clickable: true }}
              autoplay={{ delay: 3500, disableOnInteraction: false }}
              breakpoints={{
                0: { slidesPerView: 1 },
                640: { slidesPerView: 1 },
                768: { slidesPerView: 2 },
                1024: { slidesPerView: 3 },
              }}
            >
              {campaigns.map((c) => {
                const goal = getCampaignGoal(c.amount);
                const raised = getCampaignRaised(c.raised);

                return (
                  <SwiperSlide key={c._id || c.title} className="h-auto pb-2">
                    <div className="glass rounded-[1.5rem] overflow-hidden hover-lift h-full flex flex-col">
                      <div className="relative h-52 w-full overflow-hidden group">
                        {c.image ? (
                          <Image
                            src={c.image}
                            alt={c.title ? `${c.title} campaign` : "Campaign"}
                            fill
                            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-110"
                          />
                        ) : (
                          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-brand-600 via-brand-500 to-accent-500">
                            <HeartHandshake className="w-12 h-12 text-white/70" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                        {c.tag && (
                          <span className="absolute top-3 left-3 bg-gradient-to-r from-accent-500 to-accent-600 text-white font-semibold text-xs px-3 py-1.5 rounded-full shadow-md">
                            {c.tag}
                          </span>
                        )}
                      </div>

                      <div className="p-6 flex flex-col flex-1">
                        <h4 className="font-display font-bold text-lg mb-2 text-ink line-clamp-1">
                          {c.title || "Untitled Campaign"}
                        </h4>
                        <p className="text-slate-600 mb-5 text-sm leading-relaxed line-clamp-2">
                          {c.detail || c.passage || "Verified grassroots campaign by Voice of the Voiceless."}
                        </p>

                        <div className="mt-auto">
                          {goal !== null && (
                            <DonationProgress
                              goal={goal}
                              seed={c._id || c.title || "campaign"}
                              realRaised={raised}
                            />
                          )}

                          <div className="flex gap-3">
                            {goal !== null && (
                              <button
                                onClick={() => setDonateTarget({ name: c.title })}
                                className="btn btn-primary flex-1 text-sm py-2.5 px-3"
                              >
                                Donate <AiFillHeart className="text-white" />
                              </button>
                            )}
                            <button
                              onClick={() => setDetailsCampaign(c)}
                              className={`btn btn-outline text-sm py-2.5 px-3 ${
                                goal !== null ? "flex-1" : "w-full"
                              }`}
                            >
                              <Info className="w-4 h-4" /> Details
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </SwiperSlide>
                );
              })}
            </Swiper>
          </div>
        )}
      </div>

      {detailsCampaign && (
        <CampaignDetailsModal
          campaign={detailsCampaign}
          onClose={() => setDetailsCampaign(null)}
          onDonate={() => setDonateTarget({ name: detailsCampaign.title })}
        />
      )}

      <DonateDialog
        open={donateTarget !== null}
        onClose={() => setDonateTarget(null)}
        campaignName={donateTarget?.name}
      />
    </section>
  );
}
