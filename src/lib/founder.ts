/**
 * Shared rules for the "Founder & Chairman" section, used by the admin editor,
 * the API routes, and the public section so the three can never disagree.
 *
 * Pure module — no server-only imports — so it is safe to import from client
 * components and route handlers alike.
 */

/** Hard cap on how many images the slider (and the admin panel) will hold. */
export const MAX_FOUNDER_IMAGES = 5;

/** An image record as returned by the API (metadata only, no binary). */
export type FounderImage = {
  _id: string;
  title: string;
  contentType: string;
  size: number;
  /** Position in the slider, ascending. */
  order: number;
  createdAt: string;
  /**
   * Bumped whenever the bytes behind this id change. The id survives a
   * "replace image", so without it the year-long immutable cache on the
   * streaming route would keep serving the old photo.
   */
  version: number;
};

/** Every piece of copy in the section that an admin can edit. */
export type FounderContent = {
  /** Small label above the heading. */
  eyebrow: string;
  name: string;
  subtitle: string;
  /** Body copy of the "Right: Founder Content" block, one entry per paragraph. */
  paragraphs: string[];
  /** Text inside the floating quote glass chip. */
  quote: string;
};

export type FounderPayload = {
  content: FounderContent;
  images: FounderImage[];
};

/**
 * The copy the section shipped with. Used as the seed for the admin form, as
 * the render fallback before the fetch resolves, and when the database has no
 * founder document yet — so the site reads identically to before this section
 * became editable.
 */
export const DEFAULT_FOUNDER_CONTENT: FounderContent = {
  eyebrow: "Founder & Chairman",
  name: "Mohammed Azhar A",
  subtitle: "Azhar Pachalloor",
  quote: "Passion matched with transparent, sustainable impact.",
  paragraphs: [
    "A charity founder, when both roles are held by the same person, carries a unique blend of vision and responsibility. As founder, this individual conceives the charity's mission, identifies the social or environmental need, and establishes the organization's structure, funding model, and initial programs.",
    "They are often the driving force behind its early growth—recruiting the first volunteers or staff, securing start-up donations, and setting the core values and long-term goals. As chairman of the board, the same person also leads governance: guiding strategic decisions, presiding over board meetings, and ensuring financial accountability.",
    "Balancing these roles requires both entrepreneurial energy and steady leadership, because the founder's passion must be matched with the chairman's duty to remain transparent, collaborative, and focused on sustainable impact.",
  ],
};

/** Shown when no images have been uploaded yet, so the section is never blank. */
export const FALLBACK_FOUNDER_IMAGE = "/images/founder.jpeg";

/**
 * Binary for an image is streamed from this URL. The `v` param is not read by
 * the route — it exists purely to give replaced bytes a fresh cache key.
 */
export function founderImageSrc(image: Pick<FounderImage, "_id" | "version">): string {
  return `/api/founder/images/${image._id}?v=${image.version}`;
}

/* ------------------------------ Field limits ------------------------------ */

const LIMITS = {
  eyebrow: 60,
  name: 120,
  subtitle: 160,
  quote: 300,
  paragraph: 4000,
  paragraphCount: 12,
} as const;

/**
 * Coerce an untrusted/partial object into a complete FounderContent: trims,
 * caps every field, and falls back to the default for anything blank. Applied
 * on write (so the stored document is always well-formed) and on read (so a
 * document written before a field existed still renders).
 */
export function normalizeFounderContent(
  raw: Partial<FounderContent> | null | undefined
): FounderContent {
  const text = (value: unknown, max: number, fallback: string): string => {
    const trimmed = typeof value === "string" ? value.trim() : "";
    return trimmed ? trimmed.slice(0, max) : fallback;
  };

  const rawParagraphs = Array.isArray(raw?.paragraphs)
    ? raw.paragraphs
        .filter((p): p is string => typeof p === "string")
        .map((p) => p.trim().slice(0, LIMITS.paragraph))
        .filter(Boolean)
        .slice(0, LIMITS.paragraphCount)
    : [];

  return {
    eyebrow: text(raw?.eyebrow, LIMITS.eyebrow, DEFAULT_FOUNDER_CONTENT.eyebrow),
    name: text(raw?.name, LIMITS.name, DEFAULT_FOUNDER_CONTENT.name),
    subtitle: text(raw?.subtitle, LIMITS.subtitle, DEFAULT_FOUNDER_CONTENT.subtitle),
    quote: text(raw?.quote, LIMITS.quote, DEFAULT_FOUNDER_CONTENT.quote),
    paragraphs: rawParagraphs.length
      ? rawParagraphs
      : DEFAULT_FOUNDER_CONTENT.paragraphs,
  };
}

/* --------------------- Paragraphs ⇄ admin textarea text -------------------- */
/* The editor exposes body copy as one textarea where a blank line starts a new
   paragraph, which is far less fiddly than a repeater of inputs.             */

export function paragraphsToText(paragraphs: string[]): string {
  return paragraphs.join("\n\n");
}

export function textToParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+$/gm, "").trim())
    .filter(Boolean);
}
