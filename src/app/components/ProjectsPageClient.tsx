"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AiFillHeart } from "react-icons/ai";
import { ArrowLeft, ShieldCheck, Mail } from "lucide-react";
import CoreProjectsGrid from "./CoreProjectsGrid";
import CampaignDetailsModal, { type CampaignDetails } from "./CampaignDetailsModal";
import DonateDialog from "./DonateDialog";
import { CORE_PROJECTS, type CoreProject } from "../../lib/projects";

export default function ProjectsPageClient() {
  const [projects, setProjects] = useState<CoreProject[]>(CORE_PROJECTS);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [detailsProject, setDetailsProject] = useState<CampaignDetails | null>(null);
  const [donateTarget, setDonateTarget] = useState<string | undefined>(undefined);
  const [donateOpen, setDonateOpen] = useState(false);

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) setProjects(data);
      })
      .catch(() => {});
  }, []);

  const categories = [
    "All",
    ...Array.from(new Set(projects.map((p) => p.category).filter(Boolean))),
  ];

  const visibleProjects =
    selectedCategory === "All"
      ? projects
      : projects.filter((p) => p.category === selectedCategory);

  const openDonate = (title?: string) => {
    setDonateTarget(title);
    setDonateOpen(true);
  };

  const openDetails = (project: CoreProject) => {
    setDetailsProject({
      title: project.title,
      subtitle: project.subtitle,
      tag: project.category,
      detail: project.description,
      coordinators: project.coordinators,
      image: project.image,
    });
  };

  return (
    <>
      {/* Hero Banner */}
      <section
        className="relative overflow-hidden text-white py-20"
        style={{ background: "var(--gradient-hero)" }}
      >
        <span className="blob blob-accent w-96 h-96 -top-24 -right-24 opacity-40" />
        <span className="blob blob-brand w-80 h-80 -bottom-24 -left-24 opacity-40" />

        <div className="relative max-w-6xl mx-auto px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/80 hover:text-white transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>

          <span className="block text-xs font-bold uppercase tracking-[0.16em] text-accent-300">
            Voice of the Voiceless · Thiruvananthapuram, Kerala
          </span>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold mt-3 max-w-3xl leading-tight">
            Our Core Projects &amp; Grassroots Initiatives
          </h1>
          <p className="text-white/85 mt-4 max-w-2xl text-base sm:text-lg leading-relaxed">
            Five structured welfare programs spanning assistive mobility, education,
            monthly hospital meal drives, verified medical aid, and our permanent
            Charity Village vision.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openDonate("Voice of the Voiceless Core Projects")}
              className="btn bg-white text-brand-700 shadow-lg hover:-translate-y-0.5"
            >
              Support a Project <AiFillHeart className="text-accent-600" />
            </button>
            <Link
              href="/#compliance"
              className="btn btn-ghost-light"
            >
              <ShieldCheck className="w-4 h-4" />
              12A, 80G &amp; CSR-1 Compliance
            </Link>
          </div>
        </div>
      </section>

      {/* Filterable 5-Card Projects Grid */}
      <section className="bg-canvas py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap gap-2 mb-10">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition ${
                    active
                      ? "bg-gradient-to-r from-brand-600 to-accent-500 text-white border-transparent shadow-sm"
                      : "bg-white/80 text-slate-600 border-black/10 hover:border-brand-400 hover:text-brand-700"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <CoreProjectsGrid
            projects={visibleProjects}
            onDonate={(p) => openDonate(p.title)}
            onSelectDetails={openDetails}
          />

          {/* CSR Partnership Callout */}
          <div className="mt-16 rounded-[1.75rem] bg-white border border-slate-200/80 p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <span className="eyebrow">Corporate CSR &amp; Institutional Grants</span>
              <h2 className="font-display font-bold text-2xl text-ink mt-2">
                Partner With Us on Any Core Project
              </h2>
              <p className="text-slate-600 text-sm sm:text-base mt-2 leading-relaxed">
                Voice of the Voiceless is a 12A, 80G &amp; MCA CSR-1 registered
                non-profit in Thiruvananthapuram, Kerala. Reach out to sponsor a
                program or request project proposals and utilization reports.
              </p>
            </div>
            <a
              href="mailto:csr@voiceofthevoiceless.co.in?subject=CSR%20Partnership%20Inquiry"
              className="btn btn-brand shrink-0 self-start md:self-auto"
            >
              <Mail className="w-4 h-4" />
              csr@voiceofthevoiceless.co.in
            </a>
          </div>
        </div>
      </section>

      {detailsProject && (
        <CampaignDetailsModal
          campaign={detailsProject}
          onClose={() => setDetailsProject(null)}
          onDonate={() => openDonate(detailsProject.title)}
        />
      )}

      <DonateDialog
        open={donateOpen}
        onClose={() => setDonateOpen(false)}
        campaignName={donateTarget}
      />
    </>
  );
}
