import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from "@angular/core";
import { BundleHtml } from "../../html/bundle-html";
import type { ClozeView } from "../../html/cloze";
import { TPipe } from "../../i18n/t.pipe";
import type { CardTextEntry } from "../../lang/texts";
import { Icon } from "../../ui/icon";

/**
 * The same card in its other language, under the answer: to compare how one thought is put in both. It is
 * read, not graded, so the rubric has no checkboxes here. Review renders it only after the reveal, because
 * it holds the answer.
 */
@Component({
  selector: "wl-second-text",
  imports: [BundleHtml, Icon, TPipe],
  template: `<button
      class="second-h"
      [class.second-open]="open()"
      type="button"
      aria-controls="second-text"
      aria-keyshortcuts="l"
      [attr.aria-expanded]="open()"
      (click)="toggled.emit()"
    >
      <wl-icon name="chevron" />{{
        (text().lang === "ru" ? "lang.second-ru" : "lang.second-en") | t
      }}
      <kbd aria-hidden="true">l</kbd>
    </button>
    <div id="second-text" [attr.lang]="text().lang" [hidden]="!open()">
      @if (open()) {
        <div
          class="second-q"
          [wlBundleHtml]="promptHtml()"
          [cloze]="cloze()"
        ></div>
        <div class="second-a" [wlBundleHtml]="answerHtml()"></div>
        @if (reverse()) {
          <div class="explanation" [wlBundleHtml]="text().answerHtml"></div>
        } @else {
          @if (text().rubric.length > 0) {
            <ul class="second-rubric">
              @for (item of text().rubric; track $index) {
                <li>
                  <span class="rubric-text" [wlBundleHtml]="item.html"></span>
                </li>
              }
            </ul>
          }
          @if (text().explanationHtml !== "") {
            <div
              class="explanation"
              [wlBundleHtml]="text().explanationHtml"
            ></div>
          }
        }
      }
    </div>`,
  host: { class: "second-text", "data-second-text": "" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecondText {
  readonly text = input.required<CardTextEntry>();
  /** The card was asked from its answer side, so this text shows the same side first. */
  readonly reverse = input.required<boolean>();
  readonly cloze = input<ClozeView | undefined>(undefined);
  readonly open = input.required<boolean>();
  readonly toggled = output();

  protected readonly promptHtml = computed(() => {
    const { reverseHtml, questionHtml } = this.text();
    return this.reverse() ? (reverseHtml ?? questionHtml) : questionHtml;
  });
  protected readonly answerHtml = computed(() =>
    this.reverse() ? this.text().questionHtml : this.text().answerHtml,
  );
}
