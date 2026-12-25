import { Injectable, signal } from "@angular/core";
import { STUDY_LANGS, type StudyLang } from "@wastech-learn/core";
import { isUiLang, type UiLang } from "../i18n/message";
import { browserStore, type LocalStore } from "./local-store";

export const THEMES = ["system", "dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

/** The lengths the "5 minutes" session can take. */
export const SESSION_LENGTHS = [5, 10, 15] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

const KEYS = {
  lang: "wastech-learn.lang",
  theme: "wastech-learn.theme",
  sessionMinutes: "wastech-learn.session-minutes",
  studyLang: "wastech-learn.study-lang",
  secondText: "wastech-learn.second-text",
} as const;

const isTheme = (value: unknown): value is Theme =>
  THEMES.some((theme) => theme === value);

const isLength = (value: number): value is SessionLength =>
  SESSION_LENGTHS.some((length) => length === value);

const studyLangOf = (value: string | undefined): StudyLang | undefined =>
  STUDY_LANGS.find((lang) => lang === value);

/** The language the browser asks for, when it is one of ours. */
const browserLang = (): UiLang | undefined => {
  const tag = globalThis.navigator.language.slice(0, 2).toLowerCase();
  return isUiLang(tag) ? tag : undefined;
};

/**
 * Language, theme, the length of the short session and how texts in two languages are shown. They live in
 * this browser, not in the content repository: they describe this device, never what is learned, and stay
 * out of git.
 */
@Injectable({ providedIn: "root" })
export class Preferences {
  private readonly store: LocalStore = browserStore();
  private readonly storedLang = this.store.get(KEYS.lang);

  readonly lang = signal<UiLang>(
    isUiLang(this.storedLang) ? this.storedLang : (browserLang() ?? "en"),
  );
  readonly theme = signal<Theme>(
    ((value) => (isTheme(value) ? value : "system"))(
      this.store.get(KEYS.theme),
    ),
  );
  readonly sessionMinutes = signal<SessionLength>(
    ((value) => (isLength(value) ? value : 5))(
      Number(this.store.get(KEYS.sessionMinutes)),
    ),
  );

  /** The language last chosen for cards and topics; `undefined` until the first choice. */
  readonly studyLang = signal<StudyLang | undefined>(
    studyLangOf(this.store.get(KEYS.studyLang)),
  );
  /** Whether the second text opens under the answer. */
  readonly secondText = signal(this.store.get(KEYS.secondText) !== "hidden");

  setStudyLang(lang: StudyLang): void {
    this.studyLang.set(lang);
    this.store.set(KEYS.studyLang, lang);
  }

  setSecondText(shown: boolean): void {
    this.secondText.set(shown);
    this.store.set(KEYS.secondText, shown ? "shown" : "hidden");
  }

  setLang(lang: UiLang): void {
    this.lang.set(lang);
    this.store.set(KEYS.lang, lang);
  }

  /** The repository's language, used while this browser has no choice of its own. */
  suggestLang(lang: UiLang): void {
    if (!isUiLang(this.store.get(KEYS.lang))) this.lang.set(lang);
  }

  setTheme(theme: Theme): void {
    this.theme.set(theme);
    this.store.set(KEYS.theme, theme);
  }

  setSessionMinutes(minutes: SessionLength): void {
    this.sessionMinutes.set(minutes);
    this.store.set(KEYS.sessionMinutes, String(minutes));
  }
}
