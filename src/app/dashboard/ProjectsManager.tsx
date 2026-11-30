"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useConfirm } from "./ConfirmDialog";
import type { CoreProject } from "../../lib/projects";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, formatBytes } from "../../lib/media";

type Status = { kind: "success" | "error"; text: string } | null;

type Draft = {
  title: string;
  category: string;
  subtitle: string;
  description: string;
  coordinators: string;
  accent: "brand" | "accent";
  image: File | null;
  removeImage: boolean;
};

const EMPTY_DRAFT: Draft = {
  title: "",
  category: "",
  subtitle: "",
  description: "",
  coordinators: "",
  accent: "accent",
  image: null,
  removeImage: false,
};

export default function ProjectsManager({ canEdit }: { canEdit: boolean }) {
  const { confirm, confirmDialog } = useConfirm();
  const [projects, setProjects] = useState<CoreProject[] | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const [newDraft, setNewDraft] = useState<Draft>(EMPTY_DRAFT);
  const newFileRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState<CoreProject | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setProjects(Array.isArray(data) ? data : []))
      .catch(() => setProjects([]));
  }, []);

  const fileInputClass =
    "w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:font-semibold file:cursor-pointer hover:file:bg-brand-100 transition";

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || busy) return;
    if (!newDraft.title.trim()) {
      setStatus({ kind: "error", text: "Enter a project title." });
      return;
    }

    const fd = new FormData();
    fd.append("title", newDraft.title);
    fd.append("category", newDraft.category);
    fd.append("subtitle", newDraft.subtitle);
    fd.append("description", newDraft.description);
    fd.append("coordinators", newDraft.coordinators);
    fd.append("accent", newDraft.accent);
    if (newDraft.image) fd.append("image", newDraft.image);

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/projects", { method: "POST", body: fd });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.id) {
        setStatus({ kind: "error", text: payload.error || "Could not add project." });
        return;
      }
      setProjects((prev) => [...(prev ?? []), payload as CoreProject]);
      setNewDraft(EMPTY_DRAFT);
      if (newFileRef.current) newFileRef.current.value = "";
      setStatus({ kind: "success", text: "Project added to Core Projects." });
    } catch {
      setStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (project: CoreProject) => {
    setEditing(project);
    setEditDraft({
      title: project.title,
      category: project.category,
      subtitle: project.subtitle,
      description: project.description,
      coordinators: project.coordinators,
      accent: project.accent,
      image: null,
      removeImage: false,
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !editing || busy) return;
    if (!editDraft.title.trim()) {
      setStatus({ kind: "error", text: "Project title is required." });
      return;
    }

    const fd = new FormData();
    fd.append("id", editing.id);
    fd.append("title", editDraft.title);
    fd.append("category", editDraft.category);
    fd.append("subtitle", editDraft.subtitle);
    fd.append("description", editDraft.description);
    fd.append("coordinators", editDraft.coordinators);
    fd.append("accent", editDraft.accent);
    if (editDraft.removeImage) fd.append("removeImage", "true");
    if (editDraft.image) fd.append("image", editDraft.image);

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/projects", { method: "PUT", body: fd });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(payload)) {
        setStatus({
          kind: "error",
          text: payload?.error || "Could not update project.",
        });
        return;
      }
      setProjects(payload as CoreProject[]);
      setEditing(null);
      setStatus({ kind: "success", text: "Project updated." });
    } catch {
      setStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (project: CoreProject) => {
    const ok = await confirm({
      title: "Delete core project?",
      message: `Remove "${project.title}" from the homepage and /projects page?`,
    });
    if (!ok) return;

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: project.id }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ kind: "error", text: payload.error || "Could not delete project." });
        return;
      }
      setProjects(Array.isArray(payload.projects) ? payload.projects : []);
      setStatus({ kind: "success", text: "Project deleted." });
    } catch {
      setStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const move = async (from: number, to: number) => {
    if (!projects || to < 0 || to >= projects.length || busy) return;
    const next = [...projects];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);

    const prev = projects;
    setProjects(next.map((p, i) => ({ ...p, number: String(i + 1).padStart(2, "0") })));
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/projects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: next.map((p) => p.id) }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(payload)) {
        setProjects(prev);
        setStatus({ kind: "error", text: "Could not reorder projects." });
        return;
      }
      setProjects(payload as CoreProject[]);
    } catch {
      setProjects(prev);
      setStatus({ kind: "error", text: "Network error while reordering." });
    } finally {
      setBusy(false);
    }
  };

  const restoreDefaults = async () => {
    const ok = await confirm({
      title: "Restore 5 default Core Projects?",
      message:
        "This replaces the current Core Projects list with the 5 official projects (Navapatham, Padana Veedhi, Niranjana, Karunya Hastham, Thaliridam).",
      confirmLabel: "Restore Defaults",
      tone: "brand",
    });
    if (!ok) return;

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restoreDefaults: true }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(payload)) {
        setStatus({ kind: "error", text: "Could not restore default projects." });
        return;
      }
      setProjects(payload as CoreProject[]);
      setStatus({ kind: "success", text: "Restored the 5 default Core Projects." });
    } catch {
      setStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h3 className="font-display font-bold text-ink text-lg mb-1">
            Our Core Projects
          </h3>
          <p className="text-sm text-slate-500">
            Manage the projects shown in the &ldquo;Our Projects &amp; Campaigns&rdquo; grid
            on the homepage and on the dedicated <code>/projects</code> page.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={restoreDefaults}
            disabled={busy}
            className="btn btn-outline text-xs px-4 py-2 shrink-0 self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Restore 5 Defaults
          </button>
        )}
      </div>

      {status && (
        <p
          role={status.kind === "success" ? "status" : "alert"}
          className={`flex items-center gap-1.5 text-sm ${
            status.kind === "success" ? "text-emerald-600" : "text-red-600"
          }`}
        >
          {status.kind === "success" && <Check className="w-4 h-4 shrink-0" />}
          {status.text}
        </p>
      )}

      {/* Existing Core Projects List */}
      {projects === null ? (
        <div className="py-10 grid place-items-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-black/5 bg-white/60 py-10 text-center text-sm text-slate-400">
          No core projects yet. Add one below or click &ldquo;Restore 5 Defaults&rdquo;.
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p, i) => (
            <div
              key={p.id}
              className="rounded-2xl border border-black/5 bg-white/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="font-mono text-xs font-bold bg-brand-50 text-brand-700 px-2.5 py-1 rounded-lg shrink-0 mt-0.5">
                  {p.number}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display font-bold text-ink text-base">
                      {p.title}
                    </h4>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-accent-50 text-accent-700">
                      {p.category}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-brand-700 mt-0.5">
                    {p.subtitle}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {p.description}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {p.coordinators}
                  </p>
                </div>
              </div>

              {canEdit && (
                <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0 || busy}
                    aria-label={`Move ${p.title} up`}
                    className="grid place-items-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 transition"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === projects.length - 1 || busy}
                    aria-label={`Move ${p.title} down`}
                    className="grid place-items-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 transition"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    disabled={busy}
                    aria-label={`Edit ${p.title}`}
                    className="grid place-items-center w-8 h-8 rounded-lg text-brand-600 hover:bg-brand-50 transition"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    disabled={busy}
                    aria-label={`Delete ${p.title}`}
                    className="grid place-items-center w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add New Project Form */}
      {canEdit && (
        <form onSubmit={handleAdd} className="max-w-2xl space-y-3 pt-4 border-t border-black/5">
          <h4 className="font-semibold text-ink">Add New Core Project</h4>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Title (e.g. Navapatham (നവപഥം))"
              value={newDraft.title}
              onChange={(e) => setNewDraft({ ...newDraft, title: e.target.value })}
              className="dash-input"
            />
            <input
              type="text"
              placeholder="Category Badge (e.g. Disability & Mobility)"
              value={newDraft.category}
              onChange={(e) => setNewDraft({ ...newDraft, category: e.target.value })}
              className="dash-input"
            />
          </div>
          <input
            type="text"
            placeholder="Subtitle / Tagline"
            value={newDraft.subtitle}
            onChange={(e) => setNewDraft({ ...newDraft, subtitle: e.target.value })}
            className="dash-input"
          />
          <textarea
            placeholder="Description"
            value={newDraft.description}
            onChange={(e) => setNewDraft({ ...newDraft, description: e.target.value })}
            className="dash-input"
            rows={3}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Project Lead & Coordinators"
              value={newDraft.coordinators}
              onChange={(e) => setNewDraft({ ...newDraft, coordinators: e.target.value })}
              className="dash-input"
            />
            <select
              value={newDraft.accent}
              onChange={(e) =>
                setNewDraft({
                  ...newDraft,
                  accent: e.target.value === "brand" ? "brand" : "accent",
                })
              }
              className="dash-input"
            >
              <option value="accent">Accent Theme (Emerald)</option>
              <option value="brand">Brand Theme (Ocean Blue)</option>
            </select>
          </div>
          <div>
            <label className="dash-label">
              Project Image (optional — max {formatBytes(MAX_IMAGE_BYTES)})
            </label>
            <input
              ref={newFileRef}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(",")}
              onChange={(e) =>
                setNewDraft({ ...newDraft, image: e.target.files?.[0] ?? null })
              }
              className={fileInputClass}
            />
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            <Plus className="w-4 h-4" /> Add Project
          </button>
        </form>
      )}

      {/* Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Core Project"
        >
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-sm"
            onClick={() => setEditing(null)}
          />
          <form
            onSubmit={handleUpdate}
            className="relative w-full max-w-lg my-8 dash-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-ink text-lg">
                Edit Core Project
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close"
                className="grid place-items-center w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-black/5 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="dash-label">Title</label>
              <input
                type="text"
                value={editDraft.title}
                onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                className="dash-input"
              />
            </div>
            <div>
              <label className="dash-label">Category Badge</label>
              <input
                type="text"
                value={editDraft.category}
                onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                className="dash-input"
              />
            </div>
            <div>
              <label className="dash-label">Subtitle</label>
              <input
                type="text"
                value={editDraft.subtitle}
                onChange={(e) => setEditDraft({ ...editDraft, subtitle: e.target.value })}
                className="dash-input"
              />
            </div>
            <div>
              <label className="dash-label">Description</label>
              <textarea
                value={editDraft.description}
                onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                className="dash-input"
                rows={4}
              />
            </div>
            <div>
              <label className="dash-label">Project Lead &amp; Coordinators</label>
              <input
                type="text"
                value={editDraft.coordinators}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, coordinators: e.target.value })
                }
                className="dash-input"
              />
            </div>
            <div>
              <label className="dash-label">Card Theme</label>
              <select
                value={editDraft.accent}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    accent: e.target.value === "brand" ? "brand" : "accent",
                  })
                }
                className="dash-input"
              >
                <option value="accent">Accent Theme (Emerald)</option>
                <option value="brand">Brand Theme (Ocean Blue)</option>
              </select>
            </div>
            <div>
              <label className="dash-label">Replace Image (optional)</label>
              <input
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(",")}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    image: e.target.files?.[0] ?? null,
                    removeImage: false,
                  })
                }
                className={fileInputClass}
              />
              {editing.image && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-500 mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editDraft.removeImage}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, removeImage: e.target.checked })
                    }
                  />
                  Remove current image (use icon banner instead)
                </label>
              )}
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="btn btn-outline flex-1"
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn btn-brand flex-1">
                <Save className="w-4 h-4" />
                {busy ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDialog}
    </section>
  );
}
