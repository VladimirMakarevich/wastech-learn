import type { z } from "zod";
import type { Finding } from "../finding.js";
import type { TopicDoc } from "../model.js";
import { firstIssue } from "../schema/common.js";
import { frontMatterFieldLine, splitFrontMatter } from "./front-matter.js";
import { readSections } from "./sections.js";

/** Repository files as `path → text`: the only way content reaches the pure core. */
export type ContentFiles = ReadonlyMap<string, string>;

export type DocResult<FrontMatter> =
  | { readonly ok: true; readonly doc: TopicDoc<FrontMatter> }
  | { readonly ok: false; readonly finding: Finding };

/**
 * Parses one front-matter document of the content repository against its schema. A failure comes back as
 * a finding with the file and, for a schema error, the line of the field, never as a throw: one broken
 * file must not hide the rest of the repository.
 */
export const parseDoc = <FrontMatter>(
  file: string,
  text: string,
  schema: z.ZodType<FrontMatter>,
): DocResult<FrontMatter> => {
  const split = splitFrontMatter(text);
  if (!split.ok) {
    const finding: Finding =
      split.reason === "missing"
        ? {
            ruleId: "front-matter-missing",
            severity: "error",
            file,
            line: 1,
            params: {},
          }
        : {
            ruleId: "front-matter-yaml",
            severity: "error",
            file,
            line: split.line,
            params: {},
          };
    return { ok: false, finding };
  }
  const parsed = schema.safeParse(split.data);
  if (!parsed.success) {
    const { field } = firstIssue(parsed.error);
    return {
      ok: false,
      finding: {
        ruleId: "front-matter-schema",
        severity: "error",
        file,
        line: frontMatterFieldLine(text, field),
        params: { field },
      },
    };
  }
  const { title, sections } = readSections(split.body, split.bodyLine);
  return { ok: true, doc: { file, frontMatter: parsed.data, title, sections } };
};

export const sortedPaths = (files: ContentFiles, pattern: RegExp): string[] =>
  [...files.keys()].filter((path) => pattern.test(path)).sort();
