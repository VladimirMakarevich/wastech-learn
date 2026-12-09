import { exerciseItems } from "../parse/goals.js";
import type { ContentDocument } from "./document.js";

export interface ExerciseMark {
  /** Place among the module's exercises, from zero. */
  readonly index: number;
  /** The text the caller saw there; another text means the list changed meanwhile. */
  readonly text: string;
  readonly done: boolean;
  /** `YYYY-MM-DD` written after an exercise that becomes done. */
  readonly date: string;
}

/**
 * The module with one exercise ticked or unticked: `- [x] <text> (<date>)` or `- [ ] <text>`. Only the
 * checkbox and the end of the first paragraph change, so notes under the item stay as written. An
 * exercise already in the asked state keeps its date. `undefined` when the position holds no exercise
 * or another text: the file was edited since the caller read it, and guessing which item was meant
 * could tick the wrong one.
 */
export const withExerciseMark = (
  document: ContentDocument,
  mark: ExerciseMark,
): ContentDocument | undefined => {
  const section = document.sections.find(
    (candidate) => candidate.name === "Exercises",
  );
  if (section === undefined) return undefined;
  const { markdown } = section;
  const item = exerciseItems(markdown)[mark.index];
  if (item?.text !== mark.text) return undefined;
  if (item.done === mark.done) return document;
  const marker = markdown
    .slice(item.start, item.textStart)
    .replace(/\[[ xX]\]/, mark.done ? "[x]" : "[ ]");
  const text = mark.done ? `${item.text} (${mark.date})` : item.text;
  const edited = `${markdown.slice(0, item.start)}${marker}${text}${markdown.slice(item.textEnd)}`;
  return {
    ...document,
    sections: document.sections.map((candidate) =>
      candidate === section ? { ...candidate, markdown: edited } : candidate,
    ),
  };
};
