"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FaQuoteLeft } from "react-icons/fa";
import Reveal from "./Reveal";
import {
  DEFAULT_FOUNDER_CONTENT,
  FALLBACK_FOUNDER_IMAGE,
  founderImageSrc,
  type FounderImage,
  type FounderPayload,
} from "../../lib/founder";

/* The two knobs for the slider's pacing. HOLD is the interval between slides —
   one image every 10s — and FADE is how long the blurred cross-dissolve at the
   end of each interval takes, so a slide sits fully sharp for HOLD − FADE. */
const SLIDE_HOLD_MS = 10000;
const SLIDE_FADE_MS = 700;

export default function Founder() {
  /* Seeded with the copy this section shipped with, so the first paint is the
     real design (and the crawlable text) rather than an empty shell — the
     saved content replaces it as soon as /api/founder answers, well before
     this far-down section scrolls into view. */
  const [{ content, images }, setData] = useState<FounderPayload>({
    content: DEFAULT_FOUNDER_CONTENT,
    images: [],
  });

  useEffect(() => {
    let cancelled = false;

    fetch("/api/founder", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: FounderPayload | null) => {
        if (cancelled || !payload?.content) return;
        setData({
          content: payload.content,
          images: Array.isArray(payload.images) ? payload.images : [],
        });
      })
      .catch(() => {
        /* Keep the defaults already on screen. */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section id="founder" className="relative bg-white py-24 overflow-hidden">
      <span className="blob blob-brand w-96 h-96 top-10 right-[-8rem] opacity-25" />

      <div className="relative max-w-6xl mx-auto px-6">
        <div className="grid md:grid-cols-2 gap-14 items-center">
          {/* Left: Founder Image with accent frame */}
          <Reveal className="relative flex justify-center md:justify-start">
            <div className="relative w-full max-w-sm">
              {/* Gradient accent behind */}
              <div className="absolute -top-5 -left-5 w-full h-full bg-gradient-to-br from-brand-500 to-accent-500 rounded-tr-[3rem] rounded-bl-[3rem] z-0" />

              <div className="relative rounded-[1.75rem] overflow-hidden shadow-2xl z-10 ring-1 ring-black/5">
                <FounderPhotos images={images} name={content.name} />
              </div>

              {/* Floating quote glass chip */}
              <div className="absolute -bottom-6 -right-4 md:-right-8 z-20 glass-strong rounded-2xl px-5 py-4 shadow-lg max-w-[220px]">
                <FaQuoteLeft className="text-accent-500 mb-1" />
                <p className="text-sm font-medium text-ink leading-snug">
                  {content.quote}
                </p>
              </div>
            </div>
          </Reveal>

          {/* Right: Founder Content */}
          <Reveal delay={0.2}>
            <span className="eyebrow">{content.eyebrow}</span>
            <h2 className="section-title text-2xl md:text-[2.2rem] mt-4 mb-2">
              {content.name}
            </h2>
            <p className="text-lg font-semibold text-gradient mb-6">
              {content.subtitle}
            </p>

            <div className="space-y-4 text-slate-600 leading-relaxed">
              {content.paragraphs.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ Photo slider ------------------------------ */

function FounderPhotos({ images, name }: { images: FounderImage[]; name: string }) {
  const [index, setIndex] = useState(0);

  // A shrinking list (an image was deleted between renders) must not leave the
  // slider pointing past the end.
  const active = images.length ? index % images.length : 0;

  useEffect(() => {
    if (images.length < 2) return;

    // Auto-advance is decoration; honour the OS setting that asks for none.
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const timer = setInterval(
      () => setIndex((prev) => (prev + 1) % images.length),
      SLIDE_HOLD_MS
    );
    return () => clearInterval(timer);
  }, [images.length]);

  /* No uploads yet — the shipped portrait, sized by its own aspect ratio
     exactly as before this section became editable. */
  if (images.length === 0) {
    return (
      <Image
        src={FALLBACK_FOUNDER_IMAGE}
        alt={`${name}, Founder & Chairman of Voice of the Voiceless`}
        className="w-full h-auto object-cover"
        width={420}
        height={520}
        sizes="(max-width: 768px) 100vw, 420px"
        loading="lazy"
      />
    );
  }

  const alt = `${name}, Founder & Chairman of Voice of the Voiceless`;

  /* A single upload needs no stack and no timer — just the photo. */
  if (images.length === 1) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element -- streamed from
         /api/founder/images; the Next optimizer adds a hop with no gain */
      <img
        src={founderImageSrc(images[0])}
        alt={alt}
        className="w-full aspect-[4/5] object-cover"
      />
    );
  }

  return (
    /* Fixed ratio because the frames are stacked absolutely: without it the
       box would collapse and portraits of differing heights would jump. */
    <div className="relative w-full aspect-[4/5] bg-slate-100">
      {images.map((image, i) => {
        const showing = i === active;
        return (
          /* eslint-disable-next-line @next/next/no-img-element -- see above */
          <img
            key={image._id}
            src={founderImageSrc(image)}
            alt={showing ? alt : ""}
            aria-hidden={showing ? undefined : true}
            className="absolute inset-0 h-full w-full object-cover will-change-[opacity,filter,transform]"
            /* Written out rather than composed from Tailwind's filter
               utilities: those resolve an unblurred element to `filter: none`,
               which the browser cannot interpolate — the blur would snap
               instead of dissolving. */
            style={{
              opacity: showing ? 1 : 0,
              filter: `blur(${showing ? 0 : 14}px)`,
              transform: `scale(${showing ? 1 : 1.06})`,
              transitionProperty: "opacity, filter, transform",
              transitionDuration: `${SLIDE_FADE_MS}ms`,
              transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          />
        );
      })}
    </div>
  );
}
