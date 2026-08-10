"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Quote,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { useConfirm } from "./ConfirmDialog";
import {
  DEFAULT_FOUNDER_CONTENT,
  MAX_FOUNDER_IMAGES,
  founderImageSrc,
  paragraphsToText,
  textToParagraphs,
  type FounderContent,
  type FounderImage,
  type FounderPayload,
} from "../../lib/founder";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  formatBytes,
  validateMediaFile,
} from "../../lib/media";

type Status = { kind: "success" | "error"; text: string } | null;

export default function FounderManager({ canEdit }: { canEdit: boolean }) {
  const { confirm, confirmDialog } = useConfirm();

  const [content, setContent] = useState<FounderContent>(DEFAULT_FOUNDER_CONTENT);
  const [bodyText, setBodyText] = useState(
    paragraphsToText(DEFAULT_FOUNDER_CONTENT.paragraphs)
  );
  const [images, setImages] = useState<FounderImage[] | null>(null);

  const [savingContent, setSavingContent] = useState(false);
  const [contentStatus, setContentStatus] = useState<Status>(null);

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imageStatus, setImageStatus] = useState<Status>(null);
  /** Id of the image currently being replaced/deleted/moved, for its spinner. */
  const [busyId, setBusyId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const full = (images?.length ?? 0) >= MAX_FOUNDER_IMAGES;
  const locked = !canEdit;

  useEffect(() => {
    fetch("/api/founder", { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: FounderPayload) => {
        if (payload?.content) {
          setContent(payload.content);
          setBodyText(paragraphsToText(payload.content.paragraphs));
        }
        setImages(Array.isArray(payload?.images) ? payload.images : []);
      })
      .catch(() => setImages([]));
  }, []);

  /* -------------------------------- Content ------------------------------- */

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingContent || locked) return;

    const paragraphs = textToParagraphs(bodyText);
    if (!content.name.trim()) {
      setContentStatus({ kind: "error", text: "Enter the founder's name." });
      return;
    }
    if (paragraphs.length === 0) {
      setContentStatus({ kind: "error", text: "Enter the founder description." });
      return;
    }

    setSavingContent(true);
    setContentStatus(null);
    try {
      const res = await fetch("/api/founder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...content, paragraphs }),
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        setContentStatus({
          kind: "error",
          text: payload.error || payload.message || "Could not save the changes.",
        });
        return;
      }

      // Echo back what the server stored — it trims and caps the fields, so
      // the form should show the saved values, not the submitted ones.
      if (payload.content) {
        setContent(payload.content);
        setBodyText(paragraphsToText(payload.content.paragraphs));
      }
      setContentStatus({ kind: "success", text: "Founder content saved." });
    } catch {
      setContentStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setSavingContent(false);
    }
  };

  const resetToDefaults = async () => {
    const ok = await confirm({
      title: "Reset the text?",
      message:
        "This restores the original founder heading, subtitle, quote and description. Your uploaded images are not affected.",
      confirmLabel: "Reset text",
      tone: "brand",
    });
    if (!ok) return;
    setContent(DEFAULT_FOUNDER_CONTENT);
    setBodyText(paragraphsToText(DEFAULT_FOUNDER_CONTENT.paragraphs));
    setContentStatus({
      kind: "success",
      text: "Original text restored — press Save to publish it.",
    });
  };

  /* -------------------------------- Images -------------------------------- */

  const clearFileInput = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading || locked) return;

    if (full) {
      setImageStatus({
        kind: "error",
        text: `You already have ${MAX_FOUNDER_IMAGES} images. Delete one before adding another.`,
      });
      return;
    }

    // Same rules the API enforces — catch it here so the file isn't sent
    // across the wire only to be rejected.
    const invalid = validateMediaFile("image", file);
    if (invalid || !file) {
      setImageStatus({ kind: "error", text: invalid ?? "Choose an image to upload." });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", file.name.replace(/\.[^.]+$/, ""));

    setUploading(true);
    setImageStatus(null);
    try {
      const res = await fetch("/api/founder/images", { method: "POST", body: formData });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok || !payload?._id) {
        setImageStatus({
          kind: "error",
          text: payload.error || payload.message || "Upload failed. Please try again.",
        });
        return;
      }

      setImages((prev) => [...(prev ?? []), payload as FounderImage]);
      clearFileInput();
      setImageStatus({ kind: "success", text: "Image added." });
    } catch {
      setImageStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (image: FounderImage, nextFile: File) => {
    const invalid = validateMediaFile("image", nextFile);
    if (invalid) {
      setImageStatus({ kind: "error", text: invalid });
      return;
    }

    const formData = new FormData();
    formData.append("id", image._id);
    formData.append("file", nextFile);

    setBusyId(image._id);
    setImageStatus(null);
    try {
      const res = await fetch("/api/founder/images", { method: "PUT", body: formData });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok || !payload?._id) {
        setImageStatus({
          kind: "error",
          text: payload.error || payload.message || "Could not replace the image.",
        });
        return;
      }

      setImages(
        (prev) =>
          prev?.map((m) => (m._id === image._id ? (payload as FounderImage) : m)) ?? null
      );
      setImageStatus({ kind: "success", text: "Image replaced." });
    } catch {
      setImageStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (image: FounderImage) => {
    const ok = await confirm({
      title: "Delete image?",
      message:
        "Are you sure you want to delete this image? This action cannot be undone.",
    });
    if (!ok) return;

    setBusyId(image._id);
    setImageStatus(null);
    try {
      const res = await fetch("/api/founder/images", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: image._id }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setImageStatus({
          kind: "error",
          text: err.error || err.message || "Could not delete this image.",
        });
        return;
      }

      setImages((prev) => prev?.filter((m) => m._id !== image._id) ?? null);
      setImageStatus({ kind: "success", text: "Image deleted." });
    } catch {
      setImageStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusyId(null);
    }
  };

  const move = async (from: number, to: number) => {
    if (!images || to < 0 || to >= images.length) return;

    const next = [...images];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);

    // Optimistic: the arrows should feel instant. A failed save rolls back.
    const previous = images;
    setImages(next);
    setBusyId(moved._id);
    setImageStatus(null);

    try {
      const res = await fetch("/api/founder/images", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: next.map((m) => m._id) }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setImages(previous);
        setImageStatus({
          kind: "error",
          text: err.error || err.message || "Could not reorder the images.",
        });
      }
    } catch {
      setImages(previous);
      setImageStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusyId(null);
    }
  };

  /* --------------------------------- View --------------------------------- */

  return (
    <section className="space-y-10">
      <div>
        <h3 className="font-display font-bold text-ink text-lg mb-1">
          Founder &amp; Chairman
        </h3>
        <p className="text-sm text-slate-500">
          Everything in the Founder section of the home page — the photos, the
          floating quote chip, and the description beside them.
        </p>
      </div>

      {/* ------------------------------ Images ------------------------------ */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h4 className="font-semibold text-ink">Founder images</h4>
          <span
            className={`text-xs font-bold rounded-full px-2.5 py-1 ${
              full ? "bg-amber-100 text-amber-700" : "bg-slate-200/80 text-slate-500"
            }`}
          >
            {images?.length ?? 0} of {MAX_FOUNDER_IMAGES}
          </span>
        </div>
        <p className="text-sm text-slate-500 mb-4">
          Upload up to {MAX_FOUNDER_IMAGES}. With more than one, the section fades
          between them automatically; with a single image it simply shows that
          photo. Use the arrows to set the order they appear in.
        </p>

        {images === null ? (
          <div className="grid place-items-center py-14 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : images.length === 0 ? (
          <div className="rounded-2xl border border-black/5 bg-white/60 py-12 text-center">
            <p className="text-slate-400 text-sm">
              No founder images yet — the site is showing the built-in photo.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {images.map((image, i) => (
              <li
                key={image._id}
                className="relative rounded-2xl overflow-hidden border border-black/5 bg-white/60"
              >
                <div className="relative aspect-[4/5] bg-slate-200/70">
                  {/* eslint-disable-next-line @next/next/no-img-element -- streamed
                      from /api/founder/images; the Next optimizer adds a hop
                      with no gain */}
                  <img
                    src={founderImageSrc(image)}
                    alt={image.title}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="absolute top-2 left-2 grid place-items-center min-w-[1.5rem] h-6 px-1.5 rounded-full bg-ink/70 text-white text-xs font-bold">
                    {i + 1}
                  </span>
                  {busyId === image._id && (
                    <span className="absolute inset-0 grid place-items-center bg-white/60">
                      <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
                    </span>
                  )}
                </div>

                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-medium text-ink" title={image.title}>
                    {image.title}
                  </p>
                  <p className="text-[11px] text-slate-400">{formatBytes(image.size)}</p>

                  {canEdit && (
                    <div className="flex items-center gap-0.5 mt-1.5">
                      <button
                        type="button"
                        onClick={() => move(i, i - 1)}
                        disabled={i === 0 || busyId !== null}
                        aria-label={`Move ${image.title} earlier`}
                        className="grid place-items-center w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(i, i + 1)}
                        disabled={i === images.length - 1 || busyId !== null}
                        aria-label={`Move ${image.title} later`}
                        className="grid place-items-center w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <label
                        className="grid place-items-center w-7 h-7 rounded-lg text-brand-600 hover:bg-brand-50 cursor-pointer transition"
                        title="Replace this image"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span className="sr-only">Replace {image.title}</span>
                        <input
                          type="file"
                          accept={ALLOWED_IMAGE_TYPES.join(",")}
                          className="hidden"
                          disabled={busyId !== null}
                          onChange={(e) => {
                            const next = e.target.files?.[0];
                            // Reset first: picking the same file twice in a row
                            // fires no change event otherwise.
                            e.target.value = "";
                            if (next) handleReplace(image, next);
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => handleDelete(image)}
                        disabled={busyId !== null}
                        aria-label={`Delete ${image.title}`}
                        className="grid place-items-center w-7 h-7 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {canEdit && (
          <form onSubmit={handleUpload} className="mt-5 max-w-2xl space-y-3">
            <div>
              <label className="dash-label" htmlFor="founder-image">
                Add an image
                <span className="font-normal text-slate-400">
                  {" "}
                  — JPG, PNG, WebP or AVIF, max {formatBytes(MAX_IMAGE_BYTES)}
                </span>
              </label>
              <input
                id="founder-image"
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(",")}
                disabled={uploading || full}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setImageStatus(null);
                }}
                className="w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:font-semibold file:cursor-pointer hover:file:bg-brand-100 transition disabled:opacity-60"
              />
              {file && (
                <p className="text-xs text-slate-400 mt-1.5">
                  {file.name} · {formatBytes(file.size)}
                </p>
              )}
            </div>

            <StatusLine status={imageStatus} />

            <button
              type="submit"
              disabled={uploading || full}
              className="btn btn-primary w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Uploading…
                </>
              ) : (
                <>
                  <ImagePlus className="w-4 h-4" />
                  {full ? `Maximum ${MAX_FOUNDER_IMAGES} images reached` : "Add Image"}
                </>
              )}
            </button>
          </form>
        )}

        {!canEdit && <StatusLine status={imageStatus} />}
      </div>

      {/* ------------------------------- Copy ------------------------------- */}
      <form onSubmit={handleSaveContent} className="max-w-2xl space-y-4">
        <div>
          <h4 className="font-semibold text-ink">Founder text</h4>
          <p className="text-sm text-slate-500">
            The heading block beside the photo and the floating quote chip over it.
          </p>
        </div>

        <fieldset disabled={locked} className="space-y-4 border-0 p-0 m-0 disabled:opacity-70">
          <div>
            <label className="dash-label" htmlFor="founder-eyebrow">
              Label above the heading
            </label>
            <input
              id="founder-eyebrow"
              type="text"
              value={content.eyebrow}
              onChange={(e) => setContent({ ...content, eyebrow: e.target.value })}
              placeholder="Founder & Chairman"
              className="dash-input"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="dash-label" htmlFor="founder-name">
                Name
              </label>
              <input
                id="founder-name"
                type="text"
                value={content.name}
                onChange={(e) => setContent({ ...content, name: e.target.value })}
                placeholder="Mohammed Azhar A"
                className="dash-input"
              />
            </div>
            <div>
              <label className="dash-label" htmlFor="founder-subtitle">
                Subtitle
              </label>
              <input
                id="founder-subtitle"
                type="text"
                value={content.subtitle}
                onChange={(e) => setContent({ ...content, subtitle: e.target.value })}
                placeholder="Azhar Pachalloor"
                className="dash-input"
              />
            </div>
          </div>

          <div>
            <label className="dash-label" htmlFor="founder-quote">
              <Quote className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-accent-500" />
              Floating quote chip
            </label>
            <textarea
              id="founder-quote"
              value={content.quote}
              onChange={(e) => setContent({ ...content, quote: e.target.value })}
              rows={2}
              placeholder="Passion matched with transparent, sustainable impact."
              className="dash-input"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Short works best — this sits in the small glass card over the photo.
            </p>
          </div>

          <div>
            <label className="dash-label" htmlFor="founder-body">
              Description
            </label>
            <textarea
              id="founder-body"
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              rows={12}
              className="dash-input leading-relaxed"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Leave a blank line between paragraphs — each block becomes its own
              paragraph on the site.
            </p>
          </div>
        </fieldset>

        <StatusLine status={contentStatus} />

        {canEdit && (
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={resetToDefaults}
              disabled={savingContent}
              className="btn btn-outline sm:w-auto"
            >
              <RefreshCw className="w-4 h-4" /> Restore original text
            </button>
            <button
              type="submit"
              disabled={savingContent}
              className="btn btn-brand flex-1"
            >
              <Save className="w-4 h-4" />
              {savingContent ? "Saving…" : "Save Changes"}
            </button>
          </div>
        )}
      </form>

      {confirmDialog}
    </section>
  );
}

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  const good = status.kind === "success";
  return (
    <p
      role={good ? "status" : "alert"}
      className={`flex items-center gap-1.5 text-sm ${
        good ? "text-emerald-600" : "text-red-600"
      }`}
    >
      {good && <Check className="w-4 h-4 shrink-0" />}
      {status.text}
    </p>
  );
}
