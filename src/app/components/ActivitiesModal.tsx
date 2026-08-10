"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  X,
  ImageIcon,
  Video as VideoIcon,
  Play,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { mediaSrc, type MediaItem, type MediaType } from "../../lib/media";

const EXIT_MS = 200;

const TABS: { key: MediaType; label: string; Icon: typeof ImageIcon }[] = [
  { key: "image", label: "Images", Icon: ImageIcon },
  { key: "video", label: "Videos", Icon: VideoIcon },
];

export default function ActivitiesModal({ onClose }: { onClose: () => void }) {
  const [closing, setClosing] = useState(false);
  const [tab, setTab] = useState<MediaType>("image");
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Index within the active tab's list, or null when the viewer is closed. */
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Both sections come from one request, then are split by type on the client —
  // the payload is metadata only, so this is cheaper than a fetch per tab.
  const images = items?.filter((m) => m.type === "image") ?? [];
  const videos = items?.filter((m) => m.type === "video") ?? [];
  const active = tab === "image" ? images : videos;

  const requestClose = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, EXIT_MS);
  }, [onClose]);

  /* ------------------------------ Load media ----------------------------- */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/media", { cache: "no-store" });
        if (!res.ok) throw new Error("Request failed");
        const data: MediaItem[] = await res.json();
        if (cancelled) return;
        setItems(Array.isArray(data) ? data : []);
      } catch {
        if (cancelled) return;
        setItems([]);
        setError("We couldn't load the gallery. Please try again.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* --------------------- Escape, focus trap, scroll lock ------------------ */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // The viewer sits on top of the dialog, so it closes first.
        if (viewerIndex !== null) setViewerIndex(null);
        else requestClose();
        return;
      }

      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, textarea, select, video, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [requestClose, viewerIndex]);

  const switchTab = (next: MediaType) => {
    setTab(next);
    setViewerIndex(null); // indexes are per-tab; never carry one across
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activities-modal-title"
    >
      <div
        className={`fixed inset-0 bg-ink/60 backdrop-blur-sm ${
          closing ? "animate-overlay-out" : "animate-overlay-in"
        }`}
        onClick={requestClose}
      />

      <div
        ref={panelRef}
        className={`relative w-full sm:max-w-4xl my-0 sm:my-8 glass-strong rounded-t-[1.75rem] sm:rounded-[1.75rem] shadow-2xl overflow-hidden h-[92vh] sm:h-auto sm:max-h-[88vh] flex flex-col ${
          closing ? "animate-panel-out" : "animate-panel-in"
        }`}
      >
        {/* Grab handle — reads as a bottom sheet on mobile */}
        <span className="sm:hidden mx-auto mt-3 h-1.5 w-11 shrink-0 rounded-full bg-slate-300" />

        {/* ------------------------------ Header ----------------------------- */}
        <div className="shrink-0 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-black/5">
          <button
            ref={closeButtonRef}
            onClick={requestClose}
            aria-label="Close gallery"
            className="absolute top-4 right-4 z-10 grid place-items-center w-9 h-9 rounded-full bg-white/85 text-slate-600 shadow-md ring-1 ring-black/5 hover:bg-white hover:text-ink transition"
          >
            <X className="w-4 h-4" />
          </button>

          <span className="eyebrow">Our Activities</span>
          <h2
            id="activities-modal-title"
            className="font-display font-bold text-xl sm:text-2xl text-ink mt-2 leading-snug pr-10"
          >
            See What We&apos;ve Been Doing
          </h2>

          {/* Tabs */}
          <nav
            role="tablist"
            aria-label="Media type"
            className="flex gap-1.5 mt-4 p-1.5 rounded-2xl bg-white/60 border border-black/5 w-fit max-w-full"
          >
            {TABS.map(({ key, label, Icon }) => {
              const count = key === "image" ? images.length : videos.length;
              const selected = tab === key;
              return (
                <button
                  key={key}
                  role="tab"
                  aria-selected={selected}
                  onClick={() => switchTab(key)}
                  className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    selected
                      ? "bg-gradient-to-r from-brand-600 to-accent-500 text-white shadow-md"
                      : "text-slate-600 hover:text-brand-700 hover:bg-brand-50"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                  {items && (
                    <span
                      className={`text-xs font-bold rounded-full px-1.5 py-0.5 min-w-[1.25rem] ${
                        selected ? "bg-white/25 text-white" : "bg-slate-200/80 text-slate-500"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* ------------------------------ Content ---------------------------- */}
        <div className="flex-1 overflow-y-auto scroll-thin px-5 sm:px-7 py-5 sm:py-6">
          {items === null ? (
            <LoadingState />
          ) : error ? (
            <EmptyState
              icon={<AlertCircle className="w-7 h-7" />}
              title="Something went wrong"
              message={error}
            />
          ) : active.length === 0 ? (
            <EmptyState
              icon={
                tab === "image" ? (
                  <ImageIcon className="w-7 h-7" />
                ) : (
                  <VideoIcon className="w-7 h-7" />
                )
              }
              title={tab === "image" ? "No images available" : "No videos available"}
              message={
                tab === "image"
                  ? "Photos from our activities will appear here once they're added."
                  : "Videos from our activities will appear here once they're added."
              }
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              {active.map((item, i) =>
                tab === "image" ? (
                  <ImageCard key={item._id} item={item} onOpen={() => setViewerIndex(i)} />
                ) : (
                  <VideoCard key={item._id} item={item} onOpen={() => setViewerIndex(i)} />
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------- Viewer ------------------------------ */}
      {viewerIndex !== null && active[viewerIndex] && (
        <MediaViewer
          items={active}
          index={viewerIndex}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </div>
  );
}

/* ---------------------------------- Cards --------------------------------- */

function ImageCard({ item, onOpen }: { item: MediaItem; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-200/70 ring-1 ring-black/5 hover:ring-brand-400 transition shadow-sm hover:shadow-lg"
      aria-label={`View image: ${item.title}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- streamed from
          /api/media, so the Next image optimizer adds a hop without any gain */}
      <img
        src={mediaSrc(item._id)}
        alt={item.title}
        loading="lazy"
        // Thumbnails fill their tile; the viewer shows the image uncropped.
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-2.5 text-left">
        <span className="block truncate text-xs sm:text-sm font-semibold text-white">
          {item.title}
        </span>
      </span>
    </button>
  );
}

function VideoCard({ item, onOpen }: { item: MediaItem; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-ink/90 ring-1 ring-black/5 hover:ring-brand-400 transition shadow-sm hover:shadow-lg"
      aria-label={`Play video: ${item.title}`}
    >
      {/* preload="metadata" renders the first frame as a poster without
          pulling the whole file down. */}
      <video
        src={mediaSrc(item._id)}
        preload="metadata"
        muted
        playsInline
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105"
      />
      <span className="absolute inset-0 grid place-items-center bg-ink/25 transition group-hover:bg-ink/10">
        <span className="grid place-items-center w-12 h-12 rounded-full bg-white/90 text-brand-700 shadow-lg transition-transform group-hover:scale-110">
          <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
        </span>
      </span>
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-8 pb-2.5 text-left">
        <span className="block truncate text-xs sm:text-sm font-semibold text-white">
          {item.title}
        </span>
      </span>
    </button>
  );
}

/* --------------------------------- Viewer --------------------------------- */

function MediaViewer({
  items,
  index,
  onIndexChange,
  onClose,
}: {
  items: MediaItem[];
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const item = items[index];
  const isImage = item.type === "image";
  const hasSiblings = items.length > 1;

  const go = useCallback(
    (delta: number) => onIndexChange((index + delta + items.length) % items.length),
    [index, items.length, onIndexChange]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasSiblings) return;
      // Let the arrow keys scrub the video instead of changing item.
      if (!isImage) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [go, hasSiblings, isImage]);

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col animate-overlay-in"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="absolute inset-0 bg-ink/90 backdrop-blur-sm" onClick={onClose} />

      {/* Top bar */}
      <div className="relative shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))]">
        <p className="min-w-0 truncate text-sm sm:text-base font-semibold text-white/95">
          {item.title}
        </p>
        <div className="flex items-center gap-3 shrink-0">
          {hasSiblings && (
            <span className="text-xs font-semibold text-white/60 tabular-nums">
              {index + 1} / {items.length}
            </span>
          )}
          <button
            onClick={onClose}
            aria-label="Close viewer"
            className="grid place-items-center w-9 h-9 rounded-full bg-white/15 text-white hover:bg-white/25 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {hasSiblings && (
          <>
            <ViewerArrow side="left" onClick={() => go(-1)} />
            <ViewerArrow side="right" onClick={() => go(1)} />
          </>
        )}

        {isImage ? (
          /* eslint-disable-next-line @next/next/no-img-element -- see ImageCard */
          <img
            key={item._id}
            src={mediaSrc(item._id)}
            alt={item.title}
            // object-contain + intrinsic sizing: never cropped, never stretched.
            className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl select-none"
          />
        ) : (
          <video
            key={item._id}
            src={mediaSrc(item._id)}
            controls
            autoPlay
            playsInline
            preload="metadata"
            controlsList="nodownload"
            className="max-h-full max-w-full w-auto h-auto rounded-xl shadow-2xl bg-black"
          >
            Your browser doesn&apos;t support embedded video.
          </video>
        )}
      </div>
    </div>
  );
}

function ViewerArrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      onClick={onClick}
      aria-label={side === "left" ? "Previous" : "Next"}
      className={`absolute top-1/2 -translate-y-1/2 z-10 grid place-items-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 text-white hover:bg-white/30 transition ${
        side === "left" ? "left-2 sm:left-5" : "right-2 sm:right-5"
      }`}
    >
      <Icon className="w-5 h-5" />
    </button>
  );
}

/* ------------------------------ Status states ----------------------------- */

function LoadingState() {
  return (
    <div className="grid place-items-center py-16 text-slate-400">
      <Loader2 className="w-7 h-7 animate-spin" />
      <p className="mt-3 text-sm font-medium">Loading gallery…</p>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  message,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
}) {
  return (
    <div className="grid place-items-center text-center py-14 sm:py-16 px-4">
      <span className="grid place-items-center w-16 h-16 rounded-2xl bg-white/70 ring-1 ring-black/5 text-slate-400">
        {icon}
      </span>
      <h3 className="font-display font-bold text-ink text-base sm:text-lg mt-4">{title}</h3>
      <p className="text-sm text-slate-500 mt-1.5 max-w-xs">{message}</p>
    </div>
  );
}
