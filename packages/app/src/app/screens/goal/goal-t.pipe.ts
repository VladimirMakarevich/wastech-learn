import { Pipe, inject, type PipeTransform } from "@angular/core";
import { I18n } from "../../i18n/i18n";
import type { MessageParams } from "../../i18n/message";
import { translateGoal, type GoalMessageKey } from "./goal-messages";

/** `{{ 'goal.why' | tg }}`: the `t` pipe over the goal screens' catalog, impure for the same reason. */
@Pipe({ name: "tg", pure: false })
export class GoalTPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(key: GoalMessageKey, params?: MessageParams): string {
    return translateGoal(this.i18n.lang(), key, params);
  }
}
