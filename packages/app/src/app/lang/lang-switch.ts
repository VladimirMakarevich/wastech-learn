import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from "@angular/core";
import {
  STUDY_LANGS,
  type ContentLang,
  type StudyLang,
} from "@wastech-learn/core";
import { TPipe } from "../i18n/t.pipe";
import { Segmented, type Segment } from "../ui/segmented";

// Codes, not names: they read the same in every interface language and fit beside a card's chips.
const SEGMENTS: readonly Segment<ContentLang>[] = STUDY_LANGS.map((lang) => ({
  value: lang,
  label: lang.toUpperCase(),
}));

/** `RU | EN` over a text that exists in both, with the key that does the same. */
@Component({
  selector: "wl-lang-switch",
  imports: [Segmented, TPipe],
  template: `<wl-segmented
      [segments]="segments"
      [label]="'lang.text' | t"
      [shortcut]="'l'"
      [value]="lang()"
      (valueChange)="pick($event)"
    /><kbd aria-hidden="true">l</kbd>`,
  host: { class: "lang-pick", "data-lang-switch": "" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LangSwitch {
  /** The language on screen. */
  readonly lang = input.required<ContentLang>();
  readonly picked = output<StudyLang>();
  protected readonly segments = SEGMENTS;

  protected pick(value: ContentLang | undefined): void {
    const lang = STUDY_LANGS.find((candidate) => candidate === value);
    if (lang !== undefined && lang !== this.lang()) this.picked.emit(lang);
  }
}
