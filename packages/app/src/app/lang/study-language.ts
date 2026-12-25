import { Injectable, inject } from "@angular/core";
import {
  shownLang,
  type ContentLang,
  type LangWishes,
  type StudyLang,
} from "@wastech-learn/core";
import { Preferences } from "../prefs/preferences";

/** A card or a topic, as far as choosing its language goes. */
export interface Bilingual {
  readonly lang: ContentLang;
  readonly translation?: { readonly lang: ContentLang };
}

/**
 * The one place that decides which language a card or a topic is shown in and what a switch changes, so
 * Review, Topic, Cards and the quick look cannot drift apart.
 */
@Injectable({ providedIn: "root" })
export class StudyLanguage {
  private readonly preferences = inject(Preferences);

  /** `wishes` come from where the learner is: a switch on this card, the goal being studied. */
  shown(
    text: Bilingual,
    wishes: Omit<LangWishes, "remembered"> = {},
  ): ContentLang {
    return shownLang(text.lang, text.translation?.lang, {
      ...wishes,
      remembered: this.preferences.studyLang(),
    });
  }

  /** Keeps the choice in this browser for every place that is not about a goal. */
  remember(lang: StudyLang): void {
    this.preferences.setStudyLang(lang);
  }
}

/** The language a switch goes to: the one of the pair that is not on screen. */
export const switched = (shown: ContentLang): StudyLang =>
  shown === "ru" ? "en" : "ru";
