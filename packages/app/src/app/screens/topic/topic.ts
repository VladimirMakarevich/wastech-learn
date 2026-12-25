import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  Injector,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import type { StudyLang, TopicMeta } from "@wastech-learn/core";
import { AppData } from "../../data/app-data";
import { CardActions } from "../../data/card-actions";
import { topicEntries } from "../../data/git-model";
import { GitStatus } from "../../data/git-state";
import { Library } from "../../data/library";
import { intervalLabel, percent } from "../../format/duration";
import { BundleHtml } from "../../html/bundle-html";
import type { MessageKey } from "../../i18n/en";
import { I18n } from "../../i18n/i18n";
import { sectionAnchor, sectionKey } from "../../i18n/sections";
import { TPipe } from "../../i18n/t.pipe";
import { Keyboard } from "../../keys/keyboard";
import { LangSwitch } from "../../lang/lang-switch";
import { StudyLanguage } from "../../lang/study-language";
import { topicIn, switched } from "../../lang/texts";
import { vscodeLink } from "../../shell/vscode";
import { SourceEditor, type EditorFile } from "../../edit/source-editor";
import { flipCards } from "../flip/flip-model";
import { Icon } from "../../ui/icon";
import { MemoryPoint } from "../../ui/memory-point";
import { topicGoals } from "./topic-goals";

const SELF_CHECK = "Self-check";

/** Parsed as an inert document: nothing in it loads or runs while the items are counted. */
const selfCheckQuestions = (html: string): number =>
  new DOMParser()
    .parseFromString(html, "text/html")
    .body.querySelectorAll(":scope > ol > li, :scope > ul > li").length;

/** Where a section's heading is in the window; `undefined` when the section is not on the page. */
const headingTop = (anchor: string): number | undefined =>
  document.getElementById(anchor)?.getBoundingClientRect().top;

/**
 * A topic to read before reviewing it and after a mistake, after the prototype: its sections with a table of
 * contents in the interface language, the text in the topic's own, the self-check opened one question at a
 * time, and the topic's cards with their memory beside it.
 */
// Enough to recall what the glossary covers without pushing the materials off the column.
const GLOSSARY_PREVIEW = 6;

@Component({
  selector: "wl-topic",
  imports: [
    RouterLink,
    TPipe,
    BundleHtml,
    MemoryPoint,
    SourceEditor,
    Icon,
    LangSwitch,
  ],
  templateUrl: "./topic.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Topic {
  readonly domain = input.required<string>();
  readonly topic = input.required<string>();

  protected readonly data = inject(AppData);
  private readonly library = inject(Library);
  protected readonly i18n = inject(I18n);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  /** The fragment already scrolled to, so a later render of the same topic leaves the reader where they are. */
  private scrolledTo: string | null = null;
  /** Self-check questions shown so far; the section starts closed, also when another topic opens here. */
  protected readonly shown = linkedSignal({
    source: () => `${this.domain()}/${this.topic()}`,
    computation: () => 0,
  });

  protected readonly meta = computed(() => {
    const path = `${this.domain()}/${this.topic()}`;
    return this.data
      .bundle()
      ?.topics.find((candidate) => candidate.path === path);
  });

  private readonly language = inject(StudyLanguage);
  private readonly router = inject(Router);
  private readonly git = inject(GitStatus);
  private readonly cardActions = inject(CardActions);

  /**
   * This topic's files that differ from the last commit, named relative to the topic's folder, so the
   * reader sees what a Sync would send before opening the panel.
   */
  protected readonly uncommitted = computed(() => {
    const state = this.git.state();
    const path = `${this.domain()}/${this.topic()}`;
    if (state === undefined) return [];
    const prefix = `content/${path}/`;
    return topicEntries(state, path).map((entry) => ({
      path: entry.path,
      name: entry.path.startsWith(prefix)
        ? entry.path.slice(prefix.length)
        : entry.path,
      change: `git.change.${entry.change}` satisfies MessageKey,
    }));
  });

  protected setArchived(archived: boolean): void {
    void this.cardActions.topicStatus(
      `${this.domain()}/${this.topic()}`,
      archived ? "archived" : "active",
    );
  }

  /** The language chosen for reading; a part that is not translated still comes in the topic's own. */
  protected readonly lang = computed(() => {
    const topic = this.shownMeta();
    return topic === undefined ? undefined : this.language.shown(topic);
  });
  protected readonly text = computed(() => {
    const topic = this.shownMeta();
    const lang = this.lang();
    return topic === undefined || lang === undefined
      ? undefined
      : topicIn(topic, lang);
  });

  protected readonly sections = computed(() =>
    (this.text()?.sections ?? []).map((section) => {
      const key = sectionKey(section.name);
      return {
        name: section.name,
        title: key === undefined ? section.name : this.i18n.t(key),
        anchor: sectionAnchor(section.name),
        lang: section.lang,
        html: section.html,
        empty: section.html.trim() === "",
        selfCheck: section.name === SELF_CHECK,
      };
    }),
  );

  /**
   * How many questions the self-check holds: the top-level items of its lists, the same items the section
   * reveals one at a time. An item's own nested list is part of that question, not another one.
   */
  protected readonly questions = computed(() => {
    const html =
      this.text()?.sections.find((section) => section.name === SELF_CHECK)
        ?.html ?? "";
    return selfCheckQuestions(html);
  });

  /**
   * The topic's files the editor offers, in the order of its tabs: the summary first because it is what
   * the page shows, then the passport, then materials when the topic has them.
   */
  protected readonly files = computed((): readonly EditorFile[] => {
    const meta = this.meta();
    if (meta === undefined) return [];
    const dir = `content/${meta.path}`;
    return [
      ...(meta.summary.length > 0
        ? [{ path: `${dir}/summary.md`, label: "edit.tab.summary" as const }]
        : []),
      ...(meta.translation?.summary === undefined
        ? []
        : [
            {
              path: `${dir}/summary.${meta.translation.lang}.md`,
              label:
                meta.translation.lang === "ru"
                  ? ("edit.tab.summary-ru" as const)
                  : ("edit.tab.summary-en" as const),
              lang: meta.translation.lang,
            },
          ]),
      { path: `${dir}/index.md`, label: "edit.tab.index" },
      ...(meta.materialsHtml !== ""
        ? [
            {
              path: `${dir}/materials.md`,
              label: "edit.tab.materials" as const,
            },
          ]
        : []),
      ...(meta.glossary === undefined
        ? []
        : [
            {
              path: `${dir}/glossary.md`,
              label: "edit.tab.glossary" as const,
            },
          ]),
    ];
  });

  /** The summary file a section on screen was read from: the pencil must open the text it stands beside. */
  private fileOf(lang: string | undefined): EditorFile | undefined {
    const files = this.files();
    return (
      files.find((file) => file.lang !== undefined && file.lang === lang) ??
      files[0]
    );
  }

  /** The topic's terms; the side column shows the first few, the glossary screen all of them. */
  protected readonly glossary = computed(() => this.meta()?.glossary ?? []);
  protected readonly glossaryPreview = computed(() =>
    this.glossary().slice(0, GLOSSARY_PREVIEW),
  );

  /**
   * The file open in the editor and the section to start at, or `undefined` while the topic is read. The
   * topic is held with it, so a reload that drops the topic (its folder renamed elsewhere) keeps the
   * editor and its text on screen.
   */
  protected readonly editing = linkedSignal<
    string,
    | {
        readonly initial: string;
        readonly section: string | undefined;
        readonly topic: TopicMeta;
      }
    | undefined
  >({
    source: () => `${this.domain()}/${this.topic()}`,
    computation: () => undefined,
  });

  /** The topic on screen: as the bundle has it, or as it was when the editor opened. */
  protected readonly shownMeta = computed(
    () => this.meta() ?? this.editing()?.topic,
  );

  /** The goals and modules this topic is part of, each a way to its Roadmap. */
  protected readonly goals = computed(() =>
    topicGoals(
      this.data.bundle()?.goals ?? [],
      `${this.domain()}/${this.topic()}`,
    ),
  );

  protected modulesLabel(modules: readonly number[]): string {
    return this.i18n.t("topic.goal-modules", {
      count: modules.length,
      list: modules.join(", "),
    });
  }

  private readonly editButton =
    viewChild<ElementRef<HTMLButtonElement>>("editButton");
  private readonly materialsButton =
    viewChild<ElementRef<HTMLButtonElement>>("materialsButton");
  private readonly vscode = viewChild<ElementRef<HTMLAnchorElement>>("vscode");
  private readonly injector = inject(Injector);
  private returnFocus: "edit" | "materials" = "edit";

  /** VS Code opens the file the pencil would edit: the summary on screen, not the passport. */
  protected readonly editorHref = computed(() => {
    const root = this.data.status()?.contentPath;
    const file = this.fileOf(this.lang());
    return root === undefined || file === undefined
      ? null
      : vscodeLink(root, file.path);
  });

  protected readonly cards = computed(() => {
    const meta = this.meta();
    const snapshot = this.library.snapshot();
    if (meta === undefined || snapshot === undefined) return [];
    const lang = this.i18n.lang();
    const now = snapshot.now.getTime();
    const byId = new Map(snapshot.bundle.cards.map((card) => [card.id, card]));
    return meta.cards.flatMap((id) => {
      const card = byId.get(id);
      if (card === undefined) return [];
      const items = card.variants.map((variant) =>
        snapshot.state.items.get(`${id}:${variant}`),
      );
      const known = items.flatMap((item) =>
        item?.retrievability === null || item?.retrievability === undefined
          ? []
          : [item.retrievability],
      );
      const r =
        known.length === 0
          ? null
          : known.reduce((sum, value) => sum + value, 0) / known.length;
      const dues = items.flatMap((item) =>
        item?.dueAt === null || item?.dueAt === undefined ? [] : [item.dueAt],
      );
      const due = dues.length === 0 ? null : Math.min(...dues);
      return [
        {
          id,
          title: card.title,
          type: card.type,
          status: card.status,
          lang: card.lang,
          items: card.variants.map((variant) => `${id}:${variant}`).join(","),
          r,
          percent: r === null ? null : percent(lang, r),
          due:
            due === null
              ? this.i18n.t("context.new")
              : due <= now
                ? this.i18n.t("due.today")
                : this.i18n.t("due.in", {
                    interval: intervalLabel(lang, due - now),
                  }),
        },
      ];
    });
  });

  /** Active cards the quick look-through would show; without any the button is left out. */
  protected readonly flipCount = computed(() => {
    const meta = this.meta();
    const bundle = this.data.bundle();
    return meta === undefined || bundle === undefined
      ? 0
      : flipCards(meta, bundle.cards).length;
  });

  constructor() {
    const release = inject(Keyboard).register((name) => this.onKey(name));
    inject(DestroyRef).onDestroy(release);
    // The router scrolls the window to a fragment, but the page scrolls inside `main`, so the topic does it.
    afterRenderEffect(() => {
      const fragment = this.fragment() ?? null;
      if (this.sections().length === 0 || fragment === this.scrolledTo) return;
      this.scrolledTo = fragment;
      if (fragment !== null) this.scrollToSection(fragment);
    });
  }

  /** A click on the section already in the URL is no navigation for the router, so the link scrolls itself. */
  protected scrollToSection(anchor: string): void {
    document.getElementById(anchor)?.scrollIntoView({ block: "start" });
  }

  /**
   * The section being read: the last whose heading is in the top fifth of the window or above it. A short
   * section leaves the next heading in view too, so the band stays narrow. `undefined` above the first one.
   */
  private reading() {
    const limit = window.innerHeight / 5;
    return this.sections()
      .filter((section) => {
        const top = headingTop(section.anchor);
        return top !== undefined && top <= limit;
      })
      .at(-1);
  }

  /**
   * Opens the editor on the summary the reader sees, at the section given or, without one, at the one
   * being read. A section shown in the topic's own language is in the primary file whatever was chosen.
   */
  protected edit(name?: string): void {
    const topic = this.meta();
    const section =
      name === undefined
        ? this.reading()
        : this.sections().find((candidate) => candidate.name === name);
    const file = this.fileOf(section?.lang ?? this.lang());
    if (file === undefined || topic === undefined) return;
    this.returnFocus = "edit";
    this.editing.set({ initial: file.path, section: section?.name, topic });
  }

  /**
   * Reads the topic in the other language without losing the place: the two texts differ in length, so
   * the section being read is put back where its heading was.
   */
  protected switchLang(lang: StudyLang): void {
    const anchor = this.reading()?.anchor;
    const before = anchor === undefined ? undefined : headingTop(anchor);
    this.language.remember(lang);
    if (anchor === undefined || before === undefined) return;
    afterNextRender(
      () => {
        const after = headingTop(anchor);
        const page = document.getElementById(anchor)?.closest("main");
        if (after !== undefined) page?.scrollBy({ top: after - before });
      },
      { injector: this.injector },
    );
  }

  protected editMaterials(): void {
    const materials = this.files().find((file) =>
      file.path.endsWith("/materials.md"),
    );
    const topic = this.meta();
    if (materials === undefined || topic === undefined) return;
    this.returnFocus = "materials";
    this.editing.set({ initial: materials.path, section: undefined, topic });
  }

  /** Back to reading, with focus on the button that opened the editor. */
  protected closeEditor(): void {
    this.editing.set(undefined);
    afterNextRender(
      () => {
        const button =
          this.returnFocus === "materials"
            ? (this.materialsButton() ?? this.editButton())
            : this.editButton();
        button?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  private onKey(name: string): boolean {
    if (this.editing() !== undefined || this.meta() === undefined) return false;
    if (name === "e") {
      this.edit();
      return true;
    }
    if (name === "l" && this.meta()?.translation !== undefined) {
      this.switchLang(switched(this.lang() ?? "en"));
      return true;
    }
    if (name === "Shift+e") {
      this.vscode()?.nativeElement.click();
      return true;
    }
    if (name === "t" && this.glossary().length > 0) {
      void this.router.navigate([
        "/topic",
        this.domain(),
        this.topic(),
        "glossary",
      ]);
      return true;
    }
    if (name === "f" && this.flipCount() > 0) {
      void this.router.navigate([
        "/topic",
        this.domain(),
        this.topic(),
        "flip",
      ]);
      return true;
    }
    return false;
  }

  protected showNextQuestion(): void {
    this.shown.update((count) => Math.min(this.questions(), count + 1));
  }
}
