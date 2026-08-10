"use client";

import { useEffect, useRef, useState } from "react";
import {
  Upload,
  Trash2,
  Play,
  X,
  ImageIcon,
  Video as VideoIcon,
  Loader2,
} from "lucide-react";
import {
  acceptFor,
  formatBytes,
  maxBytesFor,
  mediaSrc,
  validateMediaFile,
  type MediaItem,
  type MediaType,
} from "../../lib/media";
import { useConfirm } from "./ConfirmDialog";

const TABS: { key: MediaType; label: string; Icon: typeof ImageIcon }[] = [
  { key: "image", label: "Images", Icon: ImageIcon },
  { key: "video", label: "Videos", Icon: VideoIcon },
];

export default function MediaManager({ canEdit }: { canEdit: boolean }) {
  const { confirm, confirmDialog } = useConfirm();
  const [tab, setTab] = useState<MediaType>("image");
  const [items, setItems] = useState<MediaItem[] | null>(null);

  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [preview, setPreview] = useState<MediaItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const visible = items?.filter((m) => m.type === tab) ?? [];
  const uploading = progress !== null;

  useEffect(() => {
    fetch("/api/media", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: MediaItem[]) => setItems(Array.isArray(data) ? data : []))
      .catch(() => setItems([]));
  }, []);

  const resetForm = () => {
    setTitle("");
    setFile(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const switchTab = (next: MediaType) => {
    if (uploading) return;
    setTab(next);
    resetForm();
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;

    // Same rules the API enforces — catch it here so a 100 MB upload isn't
    // sent across the wire only to be rejected.
    const invalid = validateMediaFile(tab, file);
    if (invalid || !file) {
      setError(invalid);
      return;
    }

    setError(null);
    setProgress(0);

    const formData = new FormData();
    formData.append("type", tab);
    formData.append("title", title.trim());
    formData.append("file", file);

    // XHR rather than fetch: it reports upload progress, which matters when the
    // file is a 100 MB video on a slow connection.
    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      setProgress(null);
      let payload: { error?: string } & Partial<MediaItem> = {};
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON error body — fall through to the generic message */
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload._id) {
        setItems((prev) => [payload as MediaItem, ...(prev ?? [])]);
        resetForm();
      } else {
        setError(payload.error || "Upload failed. Please try again.");
      }
    };

    xhr.onerror = () => {
      setProgress(null);
      setError("Upload failed. Check your connection and try again.");
    };

    xhr.open("POST", "/api/media");
    xhr.send(formData);
  };

  const handleDelete = async (item: MediaItem) => {
    const ok = await confirm({
      title: item.type === "image" ? "Delete image?" : "Delete video?",
      message: `Are you sure you want to delete “${item.title}”? This action cannot be undone.`,
    });
    if (!ok) return;

    const res = await fetch("/api/media", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item._id }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setError(err.error || err.message || "Could not delete this item.");
      return;
    }

    setItems((prev) => prev?.filter((m) => m._id !== item._id) ?? null);
    setPreview((p) => (p?._id === item._id ? null : p));
  };

  return (
    <section>
      <h3 className="font-display font-bold text-ink text-lg mb-1">Activities Media</h3>
      <p className="text-sm text-slate-500 mb-4">
        Uploads appear in the &ldquo;See Our Activities&rdquo; popup on the home page.
        Images and videos are kept in separate sections.
      </p>

      {/* Image / Video sub-tabs */}
      <nav className="flex gap-1.5 mb-6 p-1.5 rounded-2xl bg-white/60 border border-black/5 w-fit">
        {TABS.map(({ key, label, Icon }) => {
          const count = items?.filter((m) => m.type === key).length ?? 0;
          const selected = tab === key;
          return (
            <button
              key={key}
              onClick={() => switchTab(key)}
              disabled={uploading}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-60 ${
                selected
                  ? "bg-gradient-to-r from-brand-600 to-accent-500 text-white shadow-md"
                  : "text-slate-600 hover:text-brand-700 hover:bg-brand-50"
              }`}
            >
              <Icon className="w-4 h-4" />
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

      {/* Upload form */}
      {canEdit && (
        <form onSubmit={handleUpload} className="space-y-3 mb-8 max-w-2xl">
          <div>
            <label className="dash-label" htmlFor="media-title">
              Title <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="media-title"
              type="text"
              placeholder={tab === "image" ? "e.g. Food drive, Kochi" : "e.g. Annual report 2025"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={uploading}
              className="dash-input"
            />
          </div>

          <div>
            <label className="dash-label" htmlFor="media-file">
              {tab === "image" ? "Image file" : "Video file"}
              <span className="font-normal text-slate-400">
                {" "}
                — max {formatBytes(maxBytesFor(tab))}
              </span>
            </label>
            <input
              id="media-file"
              ref={fileInputRef}
              type="file"
              // Only the active tab's formats are selectable, so an image can
              // never land in the video section or vice versa.
              accept={acceptFor(tab)}
              disabled={uploading}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setError(null);
              }}
              className="w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:font-semibold file:cursor-pointer hover:file:bg-brand-100 transition disabled:opacity-60"
            />
            {file && (
              <p className="text-xs text-slate-400 mt-1.5">
                {file.name} · {formatBytes(file.size)}
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          {uploading && (
            <div>
              <div className="h-2 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-brand-500 to-accent-500 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                {progress! < 100 ? `Uploading… ${progress}%` : "Processing…"}
              </p>
            </div>
          )}

          <button type="submit" disabled={uploading} className="btn btn-primary w-full">
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" /> Upload {tab === "image" ? "Image" : "Video"}
              </>
            )}
          </button>
        </form>
      )}

      {/* Uploaded media */}
      {items === null ? (
        <div className="grid place-items-center py-14 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-black/5 bg-white/60 py-12 text-center">
          <p className="text-slate-400 text-sm">
            {tab === "image" ? "No images available" : "No videos available"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {visible.map((item) => (
            <div
              key={item._id}
              className="group relative rounded-2xl overflow-hidden border border-black/5 bg-white/60"
            >
              <button
                type="button"
                onClick={() => setPreview(item)}
                aria-label={`Preview ${item.title}`}
                className="relative block w-full aspect-[4/3] bg-slate-200/70"
              >
                {item.type === "image" ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- streamed
                     from /api/media; the Next optimizer adds a hop with no gain */
                  <img
                    src={mediaSrc(item._id)}
                    alt={item.title}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <>
                    <video
                      src={mediaSrc(item._id)}
                      preload="metadata"
                      muted
                      playsInline
                      tabIndex={-1}
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-cover bg-ink"
                    />
                    <span className="absolute inset-0 grid place-items-center bg-ink/25">
                      <span className="grid place-items-center w-10 h-10 rounded-full bg-white/90 text-brand-700 shadow-md">
                        <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
                      </span>
                    </span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                  <p className="text-xs text-slate-400">{formatBytes(item.size)}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    aria-label={`Delete ${item.title}`}
                    className="shrink-0 grid place-items-center w-9 h-9 rounded-lg text-red-500 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && <PreviewOverlay item={preview} onClose={() => setPreview(null)} />}
      {confirmDialog}
    </section>
  );
}

/* ------------------------------ Preview modal ----------------------------- */

function PreviewOverlay({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  useEffect(() => {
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
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col animate-overlay-in"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="absolute inset-0 bg-ink/90 backdrop-blur-sm" onClick={onClose} />

      <div className="relative shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
        <p className="min-w-0 truncate text-sm font-semibold text-white/95">{item.title}</p>
        <button
          onClick={onClose}
          aria-label="Close preview"
          className="shrink-0 grid place-items-center w-9 h-9 rounded-full bg-white/15 text-white hover:bg-white/25 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-6 pb-5">
        {item.type === "image" ? (
          /* eslint-disable-next-line @next/next/no-img-element -- see above */
          <img
            src={mediaSrc(item._id)}
            alt={item.title}
            className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl"
          />
        ) : (
          <video
            src={mediaSrc(item._id)}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className="max-h-full max-w-full w-auto h-auto rounded-xl shadow-2xl bg-black"
          />
        )}
      </div>
    </div>
  );
}
