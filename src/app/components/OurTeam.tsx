"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

type TeamMember = {
  _id?: string;
  name?: string;
  designation?: string;
  image?: string;
  bio?: string;
};

function getInitials(name?: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "VV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getVisibleDotIndices(total: number, current: number, maxDots = 7): number[] {
  if (total <= maxDots) {
    return Array.from({ length: total }, (_, i) => i);
  }
  const half = Math.floor(maxDots / 2);
  let start = Math.max(0, current - half);
  let end = start + maxDots;
  if (end > total) {
    end = total;
    start = end - maxDots;
  }
  return Array.from({ length: maxDots }, (_, i) => start + i);
}

export default function OurTeam() {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const fetchTeam = async () => {
      try {
        const res = await fetch("/api/team", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to fetch team members");
        const data = await res.json();
        if (cancelled) return;

        const validMembers = Array.isArray(data)
          ? data.filter(
              (m): m is TeamMember =>
                Boolean(m && typeof m === "object" && typeof m.name === "string" && m.name.trim())
            )
          : [];
        setTeam(validMembers);
      } catch (err) {
        if (!cancelled) {
          console.warn("Team section hidden (no team data loaded):", err);
          setTeam([]);
        }
      } finally {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      }
    };

    fetchTeam();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  // Auto-advance only when there are multiple members and reduced motion is not requested.
  useEffect(() => {
    if (team.length < 2) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % team.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [team.length]);

  // Hide the entire section while loading or when no team members are ready yet,
  // so visitors never see a broken "Loading team..." or empty state.
  if (loading || team.length === 0) {
    return null;
  }

  const safeIndex = index % team.length;
  const current = team[safeIndex];
  const next = () => setIndex((prev) => (prev + 1) % team.length);
  const prev = () => setIndex((prev) => (prev - 1 + team.length) % team.length);
  const visibleDots = getVisibleDotIndices(team.length, safeIndex);

  return (
    <section id="team" className="relative bg-canvas py-20 sm:py-24 px-4 sm:px-6 overflow-hidden">
      <span className="blob blob-accent w-96 h-96 -top-10 right-[-8rem] opacity-25" />
      <span className="blob blob-brand w-80 h-80 bottom-0 left-[-6rem] opacity-25" />

      <div className="relative text-center mb-12 sm:mb-14">
        <span className="eyebrow eyebrow-center">Our People</span>
        <h2 className="section-title text-3xl md:text-[2.6rem] mt-4">
          Meet Our <span className="text-gradient">Team</span>
        </h2>
      </div>

      <div className="relative max-w-5xl mx-auto grid md:grid-cols-2 gap-10 md:gap-14 items-center">
        {/* Profile Card */}
        <div className="flex justify-center md:justify-start min-w-0">
          <div className="relative w-64 h-80 sm:w-80 sm:h-96 ml-2 sm:ml-0">
            <div className="absolute -top-3 -left-3 sm:-top-4 sm:-left-4 w-full h-full bg-gradient-to-br from-brand-500 to-accent-500 rounded-[2rem] z-0" />
            <div className="relative w-full h-full bg-slate-100 rounded-[2rem] overflow-hidden shadow-2xl z-10 ring-1 ring-black/5">
              <AnimatePresence mode="wait">
                {current.image ? (
                  <motion.img
                    key={current.image}
                    src={current.image}
                    alt={
                      current.name
                        ? `${current.name} — Voice of the Voiceless team member`
                        : "Team member"
                    }
                    loading="lazy"
                    decoding="async"
                    width={320}
                    height={384}
                    initial={{ opacity: 0, x: 50, scale: 1.05 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -50 }}
                    transition={{ duration: 0.6 }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <motion.div
                    key={`initials-${current._id || current.name}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full h-full grid place-items-center bg-gradient-to-br from-brand-700 via-brand-600 to-accent-600 text-white"
                  >
                    <span className="font-display text-5xl font-bold tracking-wider">
                      {getInitials(current.name)}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {team.length > 1 && (
                <div className="absolute right-3 bottom-3 flex gap-2">
                  <button
                    onClick={prev}
                    aria-label="Previous member"
                    className="w-10 h-10 grid place-items-center rounded-full glass-dark text-white hover:scale-110 transition-transform"
                  >
                    <FiChevronLeft />
                  </button>
                  <button
                    onClick={next}
                    aria-label="Next member"
                    className="w-10 h-10 grid place-items-center rounded-full glass-dark text-white hover:scale-110 transition-transform"
                  >
                    <FiChevronRight />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Text Section */}
        <div className="text-center md:text-left min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={current._id || current.name}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.6 }}
              className="min-w-0"
            >
              <p className="font-mono text-sm text-accent-600 font-semibold mb-3">
                {String(safeIndex + 1).padStart(2, "0")} / {String(team.length).padStart(2, "0")}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-gradient mb-1.5 break-words">
                {current.name}
              </h3>
              {current.designation && (
                <p className="text-sm font-semibold uppercase tracking-wider text-brand-700 mb-4 break-words">
                  {current.designation}
                </p>
              )}
              <p className="text-slate-600 leading-relaxed text-base sm:text-lg mt-2 break-words">
                {current.bio ||
                  "Trustee and core team member supporting grassroots welfare and disability inclusion initiatives across Kerala."}
              </p>
            </motion.div>
          </AnimatePresence>

          {team.length > 1 && (
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mt-8">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous team member"
                className="w-8 h-8 grid place-items-center rounded-full bg-white text-slate-600 ring-1 ring-black/10 hover:text-brand-700 hover:ring-brand-400 transition md:hidden"
              >
                <FiChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-1">
                {visibleDots.map((dotIndex) => (
                  <button
                    key={dotIndex}
                    type="button"
                    onClick={() => setIndex(dotIndex)}
                    aria-label={`Go to member ${dotIndex + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      dotIndex === safeIndex
                        ? "w-7 bg-gradient-to-r from-brand-600 to-accent-500"
                        : "w-2 bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={next}
                aria-label="Next team member"
                className="w-8 h-8 grid place-items-center rounded-full bg-white text-slate-600 ring-1 ring-black/10 hover:text-brand-700 hover:ring-brand-400 transition md:hidden"
              >
                <FiChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
