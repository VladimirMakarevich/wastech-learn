import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import type { TermKind, TopicMeta } from "@wastech-learn/core";
import { AppData } from "../../data/app-data";
import { CardActions } from "../../data/card-actions";
import { BundleHtml } from "../../html/bundle-html";
import { I18n } from "../../i18n/i18n";
import type { MessageParams } from "../../i18n/message";
import { Keyboard } from "../../keys/keyboard";
import { goalScope } from "../../session/goal-scope";
import { Segmented, type Segment } from "../../ui/segmented";
import { Toasts } from "../../ui/toast";
import { shuffle, step } from "../flip/flip-model";
import { translateGoal } from "../goal/goal-messages";
import {
  translateGlossary,
  type GlossaryMessageKey,
} from "./glossary-messages";
import {
  NO_GLOSSARY_FILTERS,
  filterGlossary,
  glossaryOptions,
  glossaryRows,
  keepRowOrder,
  rememberedCount,
  type GlossaryDirection,
  type GlossaryFilters,
  type GlossaryOrder,
  type GlossaryRow,
  type GlossaryView,
} from "./glossary-model";

/** What the glossary is over, with the way back to where it was opened. */
interface GlossaryHeading {
  readonly title: string;
  readonly lang: string | null;
  readonly back: readonly string[] | null;
  readonly backQuery: Readonly<Record<string, string>>;
  readonly backLabel: string;
  readonly emptyText: string;
  /** Topic paths in learning order; `undefined` for every topic. */
  readonly paths: readonly string[] | undefined;
  /** Several topics: each row names its own, and the filters by domain and topic make sense. */
  readonly many: boolean;
}

type CardOrder = "list" | "shuffled";

/**
 * The terms of a topic, a goal's module, a whole goal or every topic, as a list to scan or as cards to flip
 * through before studying. Flipping is reading, not review: nothing reaches the log. "Remember" is the one
 * write here, and it turns a term into a card only when the learner asks for it.
 */
@Component({
  selector: "wl-glossary",
  imports: [RouterLink, BundleHtml, Segmented],
  templateUrl: "./glossary.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Glossary {
  /** A topic's glossary: `topic/:domain/:topic/glossary`. */
  readonly domain = input<string | undefined>(undefined);
  readonly topic = input<string | undefined>(undefined);
  /** A goal's: `goal/:slug/glossary`, narrowed to one module by `?module=`. */
  readonly slug = input<string | undefined>(undefined);
  readonly module = input<string | undefined>(undefined);
  /** `?view=cards` opens the cards; the list is the default. */
  readonly view = input<string | undefined>(undefined);

  protected readonly data = inject(AppData);
  protected readonly i18n = inject(I18n);
  private readonly actions = inject(CardActions);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);

  protected tg(key: GlossaryMessageKey, params?: MessageParams): string {
    return translateGlossary(this.i18n.lang(), key, params);
  }

  private readonly topicMeta = computed((): TopicMeta | undefined => {
    const domain = this.domain();
    const topic = this.topic();
    if (domain === undefined || topic === undefined) return undefined;
    const path = `${domain}/${topic}`;
    return this.data.bundle()?.topics.find((other) => other.path === path);
  });

  private readonly scope = computed(() => {
    const slug = this.slug();
    return slug === undefined
      ? undefined
      : goalScope(this.data.bundle()?.goals, slug, this.module());
  });

  protected readonly heading = computed((): GlossaryHeading | undefined => {
    const lang = this.i18n.lang();
    if (this.domain() !== undefined) {
      const meta = this.topicMeta();
      return meta === undefined
        ? undefined
        : {
            title: meta.title,
            lang: meta.lang,
            back: ["/topic", ...meta.path.split("/")],
            backQuery: {},
            backLabel: this.tg("glossary.back-topic"),
            emptyText: this.tg("glossary.empty-topic"),
            paths: [meta.path],
            many: false,
          };
    }
    if (this.slug() !== undefined) {
      const scope = this.scope();
      return scope === undefined
        ? undefined
        : {
            title:
              scope.module === undefined
                ? scope.goal.title
                : `${scope.goal.title} · ${scope.module.title}`,
            lang: scope.goal.lang,
            back: ["/goal", scope.goal.slug],
            backQuery:
              scope.module === undefined ? {} : { module: scope.module.id },
            backLabel: translateGoal(lang, "goal.open"),
            emptyText: this.tg("glossary.empty-scope"),
            paths: scope.topics,
            many: true,
          };
    }
    return {
      title: this.tg("glossary.title-all"),
      lang: null,
      back: null,
      backQuery: {},
      backLabel: "",
      emptyText: this.tg("glossary.empty-all"),
      paths: undefined,
      many: true,
    };
  });

  /** What the screen says when the topic or goal it was opened on is not in the content. */
  protected readonly missingText = computed(() => {
    const slug = this.slug();
    if (slug === undefined) return this.i18n.t("topic.missing");
    const goalThere = this.data
      .bundle()
      ?.goals?.some((goal) => goal.slug === slug);
    return translateGoal(
      this.i18n.lang(),
      goalThere === true ? "goal.module-missing" : "goal.missing",
    );
  });

  private readonly routeKey = computed(() =>
    [this.domain(), this.topic(), this.slug(), this.module()].join("/"),
  );

  private readonly rows = computed((): readonly GlossaryRow[] => {
    const topics = this.data.bundle()?.topics ?? [];
    const heading = this.heading();
    return heading === undefined ? [] : glossaryRows(topics, heading.paths);
  });

  protected readonly options = computed(() => glossaryOptions(this.rows()));
  /** "12 terms · 3 in review": how much there is, and how much of it the learner chose to keep. */
  protected readonly countLine = computed(() => {
    const total = this.rows().length;
    const remembered = rememberedCount(this.rows());
    const terms = this.tg("glossary.terms", { count: total });
    return remembered === 0
      ? terms
      : `${terms} · ${this.tg("glossary.in-review", { count: remembered })}`;
  });

  protected readonly filters = linkedSignal<string, GlossaryFilters>({
    source: () => this.routeKey(),
    computation: () => NO_GLOSSARY_FILTERS,
  });

  protected readonly order = linkedSignal<string, GlossaryOrder>({
    source: () => this.routeKey(),
    computation: () => "topic",
  });

  protected readonly mode = linkedSignal<string | undefined, GlossaryView>({
    source: () => this.view(),
    computation: (view) => (view === "cards" ? "cards" : "list"),
  });

  protected readonly shown = computed(() =>
    filterGlossary(this.rows(), this.filters(), this.order()),
  );

  protected readonly filtered = computed(
    () =>
      this.filters().q !== "" ||
      this.filters().domain !== "" ||
      this.filters().topic !== "" ||
      this.filters().kind !== "",
  );

  protected readonly views = computed((): readonly Segment<GlossaryView>[] => [
    { value: "list", label: this.tg("glossary.view-list") },
    { value: "cards", label: this.tg("glossary.view-cards"), key: "v" },
  ]);

  protected readonly orders = computed(
    (): readonly Segment<GlossaryOrder>[] => [
      { value: "topic", label: this.tg("glossary.order-topic") },
      { value: "alpha", label: this.tg("glossary.order-alpha") },
    ],
  );

  protected readonly kinds = computed((): readonly Segment<"" | TermKind>[] => [
    { value: "", label: this.tg("glossary.all") },
    { value: "term", label: this.tg("glossary.kind-term") },
    { value: "buzzword", label: this.tg("glossary.kind-buzzword") },
  ]);

  // Cards: the shown rows one at a time, the back hidden until asked for, so a term is recalled first.

  protected readonly direction = signal<GlossaryDirection>("term");
  protected readonly showAll = signal(false);
  protected readonly cardOrder = linkedSignal<string, CardOrder>({
    source: () => this.routeKey(),
    computation: () => "list",
  });

  protected readonly directions = computed(
    (): readonly Segment<GlossaryDirection>[] => [
      { value: "term", label: this.tg("glossary.direction-term") },
      {
        value: "definition",
        label: this.tg("glossary.direction-definition"),
        key: "d",
      },
    ],
  );

  protected readonly cardOrders = computed(
    (): readonly Segment<CardOrder>[] => [
      { value: "list", label: this.tg("glossary.order-cards-list") },
      {
        value: "shuffled",
        label: this.tg("glossary.order-cards-shuffled"),
        key: "s",
      },
    ],
  );

  private readonly deck = linkedSignal<
    { readonly order: CardOrder; readonly rows: readonly GlossaryRow[] },
    readonly GlossaryRow[]
  >({
    source: () => ({ order: this.cardOrder(), rows: this.shown() }),
    computation: ({ order, rows }, previous) => {
      if (order === "list") return rows;
      // A content reload, after "Remember" say, keeps the shuffled order so the place is not lost.
      return previous?.source.order === "shuffled"
        ? keepRowOrder(previous.value, rows)
        : shuffle(rows, Math.random);
    },
  });

  protected readonly index = linkedSignal<readonly GlossaryRow[], number>({
    source: () => this.deck(),
    computation: (deck, previous) => {
      if (previous === undefined) return 0;
      const key = previous.source[previous.value]?.key;
      const same = deck.findIndex((row) => row.key === key);
      return same === -1 ? Math.min(previous.value, deck.length) : same;
    },
  });

  protected readonly revealed = linkedSignal<string | undefined, boolean>({
    // Keyed by the card, not its place: a filter can put another term at the same index.
    source: () => this.row()?.key,
    computation: () => false,
  });

  protected readonly total = computed(() => this.deck().length);
  protected readonly row = computed(() => this.deck()[this.index()]);
  protected readonly finished = computed(
    () => this.total() > 0 && this.index() >= this.total(),
  );
  protected readonly progress = computed(() =>
    this.total() === 0 ? 0 : Math.min(1, (this.index() + 1) / this.total()),
  );
  protected readonly backShown = computed(
    () => this.showAll() || this.revealed(),
  );

  // The Cards screen narrows by review items, and a remembered term's card asks in both directions.
  protected cardItems(id: string): string {
    const card = this.data.bundle()?.cards.find((other) => other.id === id);
    return (card?.variants ?? ["main"])
      .map((variant) => `${id}:${variant}`)
      .join(",");
  }

  /** Terms being turned into cards, so a second click waits for the first. */
  protected readonly remembering = signal<ReadonlySet<string>>(new Set());

  constructor() {
    const release = inject(Keyboard).register((name) => this.onKey(name));
    inject(DestroyRef).onDestroy(release);
  }

  protected set<Key extends keyof GlossaryFilters>(
    key: Key,
    value: GlossaryFilters[Key],
  ): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  protected clear(): void {
    this.filters.set(NO_GLOSSARY_FILTERS);
  }

  protected setMode(view: GlossaryView | undefined): void {
    if (view === undefined || view === this.mode()) return;
    this.mode.set(view);
    this.restart();
  }

  protected setOrder(order: GlossaryOrder | undefined): void {
    if (order !== undefined) this.order.set(order);
  }

  protected setKind(kind: "" | TermKind | undefined): void {
    if (kind !== undefined) this.set("kind", kind);
  }

  protected setDirection(direction: GlossaryDirection | undefined): void {
    if (direction !== undefined) this.direction.set(direction);
  }

  protected setCardOrder(order: CardOrder | undefined): void {
    if (order === undefined || order === this.cardOrder()) return;
    this.cardOrder.set(order);
    this.restart();
  }

  protected move(delta: number): void {
    this.index.update((index) => step(index, this.total(), delta));
  }

  /** Space: the back first, then the next card. */
  protected advance(): void {
    if (this.backShown()) this.move(1);
    else this.revealed.set(true);
  }

  protected restart(): void {
    if (this.cardOrder() === "shuffled")
      this.deck.set(shuffle(this.shown(), Math.random));
    this.index.set(0);
    this.revealed.set(false);
  }

  protected async remember(row: GlossaryRow): Promise<void> {
    if (row.term.card !== null || this.remembering().has(row.key)) return;
    this.remembering.update((keys) => new Set([...keys, row.key]));
    try {
      const done = await this.actions.rememberTerm(row.topic, row.term.term);
      if (done) {
        this.toasts.show(
          this.tg("glossary.remember-done", { term: row.term.term }),
        );
        await this.data.refreshContent();
      }
    } finally {
      this.remembering.update(
        (keys) => new Set([...keys].filter((key) => key !== row.key)),
      );
    }
  }

  private onKey(name: string): boolean {
    const heading = this.heading();
    if (heading === undefined) return false;
    if (name === "v") {
      this.setMode(this.mode() === "cards" ? "list" : "cards");
      return true;
    }
    if (name === "Escape" || name === "o") {
      if (heading.back === null) return false;
      void this.router.navigate(heading.back, {
        queryParams: heading.backQuery,
      });
      return true;
    }
    if (this.mode() !== "cards" || this.total() === 0) return false;
    switch (name) {
      case "Space":
        if (this.finished()) return false;
        this.advance();
        return true;
      case "ArrowRight":
      case "j":
        this.move(1);
        return true;
      case "ArrowLeft":
      case "k":
        this.move(-1);
        return true;
      case "Home":
        this.index.set(0);
        return true;
      case "End":
        this.index.set(Math.max(0, this.total() - 1));
        return true;
      case "d":
        this.direction.update((direction) =>
          direction === "term" ? "definition" : "term",
        );
        return true;
      case "s":
        this.setCardOrder(
          this.cardOrder() === "shuffled" ? "list" : "shuffled",
        );
        return true;
      case "r":
        this.restart();
        return true;
      default:
        return false;
    }
  }
}
