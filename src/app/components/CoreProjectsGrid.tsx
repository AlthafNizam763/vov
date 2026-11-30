"use client";

import Image from "next/image";
import { AiFillHeart } from "react-icons/ai";
import {
  Accessibility,
  GraduationCap,
  Utensils,
  HeartPulse,
  Building2,
  Users,
  Info,
} from "lucide-react";
import type { CoreProject } from "../../lib/projects";

function ProjectIcon({ id }: { id: string }) {
  const cls = "w-11 h-11 text-white/90";
  switch (id) {
    case "navapatham":
      return <Accessibility className={cls} />;
    case "padana-veedhi":
      return <GraduationCap className={cls} />;
    case "niranjana":
      return <Utensils className={cls} />;
    case "karunya-hastham":
      return <HeartPulse className={cls} />;
    default:
      return <Building2 className={cls} />;
  }
}

export default function CoreProjectsGrid({
  projects,
  onDonate,
  onSelectDetails,
}: {
  projects: CoreProject[];
  onDonate: (project: CoreProject) => void;
  onSelectDetails: (project: CoreProject) => void;
}) {
  // Use a 6-column grid when all 5 core projects are shown so row 1 has 3 cards
  // and row 2 has 2 wider cards with no awkward empty slot.
  const useBalancedFiveLayout = projects.length === 5;

  return (
    <div
      className={
        useBalancedFiveLayout
          ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6"
          : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      }
    >
      {projects.map((project, i) => {
        const spanClass = useBalancedFiveLayout
          ? i < 3
            ? "lg:col-span-2"
            : "lg:col-span-3"
          : "";

        return (
          <article
            key={project.id}
            className={`glass rounded-[1.5rem] overflow-hidden hover-lift flex flex-col ${spanClass}`}
          >
            {/* Card Visual Header */}
            <div className="relative h-48 w-full overflow-hidden group shrink-0">
              {project.image ? (
                <Image
                  src={project.image}
                  alt={project.title}
                  fill
                  unoptimized={project.image.startsWith("/api/")}
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div
                  className={`absolute inset-0 flex flex-col items-center justify-center gap-2 ${
                    project.accent === "accent"
                      ? "bg-gradient-to-br from-accent-600 via-accent-500 to-brand-600"
                      : "bg-gradient-to-br from-brand-700 via-brand-600 to-accent-500"
                  }`}
                >
                  <ProjectIcon id={project.id} />
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-white/80">
                    Project {project.number}
                  </span>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

              <span className="absolute top-3 left-3 max-w-[calc(100%-3.5rem)] bg-gradient-to-r from-brand-700/95 to-accent-600/95 text-white font-semibold text-[11px] sm:text-xs px-3 py-1.5 rounded-full shadow-md backdrop-blur-sm">
                {project.category}
              </span>

              <span className="absolute bottom-3 right-3 font-mono text-xs font-bold text-white/90 bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-full">
                {project.number}
              </span>
            </div>

            {/* Card Body */}
            <div className="p-6 flex flex-col flex-1">
              <h3 className="font-display font-bold text-xl text-ink leading-snug">
                {project.title}
              </h3>
              <p className="text-sm font-semibold text-brand-700 mt-1 mb-3">
                {project.subtitle}
              </p>
              <p className="text-slate-600 text-sm leading-relaxed mb-5">
                {project.description}
              </p>

              {/* Coordinator / Leadership bar */}
              <div className="mt-auto space-y-4">
                <div className="rounded-xl bg-white/80 border border-slate-200/80 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-700">
                  <Users className="w-4 h-4 text-accent-600 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">
                    {project.coordinators}
                  </span>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => onDonate(project)}
                    className="btn btn-primary flex-1 text-sm py-2.5 px-3"
                  >
                    Support <AiFillHeart className="text-white" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectDetails(project)}
                    className="btn btn-outline flex-1 text-sm py-2.5 px-3"
                  >
                    <Info className="w-4 h-4" /> Details
                  </button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
