import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { Library } from "../../data/library";
import { I18n } from "../../i18n/i18n";
import type { GoalMessageKey } from "../goal/goal-messages";
import { GoalTPipe } from "../goal/goal-t.pipe";
import { Icon } from "../../ui/icon";
import {
  coverageText,
  goalsOverview,
  horizonText,
  memoryText,
  type GoalRow,
} from "../goal/goal-model";

/**
 * The learning goals: those being worked on, then drafts, each with how much of it is captured and how
 * much is remembered. Finished and archived goals wait behind a button, as archived topics do on Home.
 */
@Component({
  selector: "wl-goals",
  imports: [RouterLink, GoalTPipe, Icon],
  templateUrl: "./goals.html",
  styleUrl: "./goals.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Goals {
  private readonly library = inject(Library);
  protected readonly i18n = inject(I18n);
  protected readonly showRest = signal(false);

  protected readonly model = computed(() => {
    const snapshot = this.library.snapshot();
    return snapshot === undefined ? undefined : goalsOverview(snapshot);
  });

  /**
   * Active goals, then drafts, then the done and archived ones, which stay folded behind a button until
   * asked for; a group without goals is left out.
   */
  protected readonly groups = computed(() => {
    const model = this.model();
    if (model === undefined) return [];
    const groups: readonly {
      readonly key: GoalMessageKey;
      readonly id: string;
      readonly rows: readonly GoalRow[];
      readonly folded: boolean;
    }[] = [
      { key: "goals.active", id: "active", rows: model.active, folded: false },
      { key: "goals.drafts", id: "draft", rows: model.drafts, folded: false },
      { key: "goals.rest", id: "rest", rows: model.rest, folded: true },
    ];
    return groups.filter((group) => group.rows.length > 0);
  });

  protected meta(row: GoalRow): string {
    const lang = this.i18n.lang();
    const timeZone = this.library.snapshot()?.context.config.timezone ?? "UTC";
    return [
      horizonText(lang, row.horizonStart, timeZone),
      coverageText(lang, row.coverage),
    ]
      .filter((part) => part !== null)
      .join(" · ");
  }

  protected memory(row: GoalRow): string {
    return memoryText(this.i18n.lang(), row.memory) ?? "";
  }
}
