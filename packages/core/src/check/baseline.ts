import { splitFrontMatter } from "../parse/front-matter.js";
import { readSections, type Section } from "../parse/sections.js";

export interface EarlierDocument {
  /** `status` of its front matter as written, not validated: an old file may break today's schema. */
  readonly status: unknown;
  readonly sections: readonly Section[];
}

/** An earlier version of a content file, read only as far as comparing texts needs. */
export const earlierDocument = (text: string): EarlierDocument | undefined => {
  const split = splitFrontMatter(text);
  if (!split.ok) return undefined;
  const { data } = split;
  return {
    status:
      typeof data === "object" && data !== null && "status" in data
        ? data.status
        : undefined,
    sections: readSections(split.body, split.bodyLine).sections,
  };
};
