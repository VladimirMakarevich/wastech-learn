import {
  readDocument,
  withTermCardMoved,
  writeDocument,
} from "@wastech-learn/core";
import { calendarDate, type Snapshot, type Workspace } from "../workspace.js";

/**
 * The topic's glossary with a card's term moved to its successor or unlinked, as path and text, or
 * `undefined` when no term links the card. A write that removes or replaces a card carries it in the
 * same transaction, so a term never points at a card that is gone.
 */
export const glossaryRelinked = (
  workspace: Workspace,
  snapshot: Snapshot,
  topicDir: string,
  from: string,
  to: string | undefined,
): readonly [string, string] | undefined => {
  const path = `${topicDir}/glossary.md`;
  const text = snapshot.files.get(path);
  const document = text === undefined ? undefined : readDocument(text);
  if (document === undefined) return undefined;
  const moved = withTermCardMoved(
    document,
    from,
    to,
    calendarDate(workspace.options.now(), snapshot.config.timezone),
  );
  return moved === undefined ? undefined : [path, writeDocument(moved)];
};
