import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import type { CardEntry, StudyLang } from "@wastech-learn/core";
import { AppData } from "../../data/app-data";
import { BundleHtml } from "../../html/bundle-html";
import type { ClozeView } from "../../html/cloze";
import { I18n } from "../../i18n/i18n";
import { TPipe } from "../../i18n/t.pipe";
import { Keyboard } from "../../keys/keyboard";
import { LangSwitch } from "../../lang/lang-switch";
import { StudyLanguage } from "../../lang/study-language";
import { textIn, switched } from "../../lang/texts";
import { vscodeLink } from "../../shell/vscode";
import { Icon } from "../../ui/icon";
import { Segmented, type Segment } from "../../ui/segmented";
import { goalScope } from "../../session/goal-scope";
import { translateGoal } from "../goal/goal-messages";
import {
  flipCards,
  keepOrder,
  scopeFlipCards,
  shuffle,
  step,
  type FlipOrder,
} from "./flip-model";

/** No card has gap 0, so every gap reads as filled text: the whole answer is on screen at once. */
const ALL_GAPS_OPEN: ClozeView = { asked: 0, revealed: true };

/** What the look-through is over, with the way back to where it was opened. */
interface FlipHeading {
  readonly title: string;
  readonly lang: string;
  readonly back: readonly string[];
  readonly backQuery: Readonly<Record<string, string>>;
  readonly backLabel: string;
  readonly emptyText: string;
}

/**
 * A quick look through the cards of a topic, or of a goal's module or the whole goal, before an interview
 * or an exam: one card at a time with its question and answer together, in order or shuffled. It is
 * reading, not recall, so it writes nothing: no event reaches the log and the schedule stays as it was.
 */
@Component({
  selector: "wl-flip",
  imports: [RouterLink, TPipe, BundleHtml, Icon, Segmented, LangSwitch],
  templateUrl: "./flip.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Flip {
  /** A topic's look-through: `topic/:domain/:topic/flip`. */
  readonly domain = input<string | undefined>(undefined);
  readonly topic = input<string | undefined>(undefined);
  /** A goal's: `goal/:slug/flip`, narrowed to one module by `?module=`. */
  readonly slug = input<string | undefined>(undefined);
  readonly module = input<string | undefined>(undefined);

  protected readonly data = inject(AppData);
  protected readonly i18n = inject(I18n);
  private readonly language = inject(StudyLanguage);
  private readonly router = inject(Router);
  protected readonly clozeView = ALL_GAPS_OPEN;

  protected readonly meta = computed(() => {
    const domain = this.domain();
    const topic = this.topic();
    if (domain === undefined || topic === undefined) return undefined;
    const path = `${domain}/${topic}`;
    return this.data
      .bundle()
      ?.topics.find((candidate) => candidate.path === path);
  });

  private readonly scope = computed(() => {
    const slug = this.slug();
    return slug === undefined
      ? undefined
      : goalScope(this.data.bundle()?.goals, slug, this.module());
  });

  protected readonly heading = computed((): FlipHeading | undefined => {
    const lang = this.i18n.lang();
    const meta = this.meta();
    if (meta !== undefined)
      return {
        title: meta.title,
        lang: meta.lang,
        back: ["/topic", ...meta.path.split("/")],
        backQuery: {},
        backLabel: this.i18n.t("flip.back"),
        emptyText: this.i18n.t("flip.empty"),
      };
    const scope = this.scope();
    if (scope === undefined) return undefined;
    return {
      title:
        scope.module === undefined
          ? scope.goal.title
          : `${scope.goal.title} · ${scope.module.title}`,
      lang: scope.goal.lang,
      back: ["/goal", scope.goal.slug],
      backQuery: scope.module === undefined ? {} : { module: scope.module.id },
      backLabel: translateGoal(lang, "goal.open"),
      emptyText: translateGoal(lang, "goal.flip-empty"),
    };
  });

  /** What the screen says when the topic or the goal it was opened on is not in the content. */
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

  /** The cards in their own order; a reload of the content keeps the look-through going. */
  private readonly ordered = computed((): readonly CardEntry[] => {
    const bundle = this.data.bundle();
    if (bundle === undefined) return [];
    const meta = this.meta();
    if (meta !== undefined) return flipCards(meta, bundle.cards);
    const scope = this.scope();
    return scope === undefined
      ? []
      : scopeFlipCards(scope.topics, bundle.topics, bundle.cards);
  });

  protected readonly order = linkedSignal<string, FlipOrder>({
    source: () =>
      [this.domain(), this.topic(), this.slug(), this.module()].join("/"),
    computation: () => "topic",
  });

  protected readonly orders = computed((): readonly Segment<FlipOrder>[] => [
    { value: "topic", label: this.i18n.t("flip.order-topic") },
    { value: "shuffled", label: this.i18n.t("flip.order-shuffled"), key: "s" },
  ]);

  /**
   * The cards in the order on screen. Shuffled anew each time the order is switched or the look-through
   * starts again, so a second pass does not repeat the first one's sequence.
   */
  private readonly deck = linkedSignal<
    { readonly order: FlipOrder; readonly cards: readonly CardEntry[] },
    readonly CardEntry[]
  >({
    source: () => ({ order: this.order(), cards: this.ordered() }),
    computation: ({ order, cards }, previous) => {
      if (order === "topic") return cards;
      // A content reload keeps the shuffled order of the cards already there, so the place is not lost.
      return previous?.source.order === "shuffled"
        ? keepOrder(previous.value, cards)
        : shuffle(cards, Math.random);
    },
  });

  /** Position in the deck; `total` is the calm end of the look-through. A new order starts from the top. */
  protected readonly index = linkedSignal<readonly CardEntry[], number>({
    source: () => this.deck(),
    computation: (deck, previous) => {
      if (previous === undefined) return 0;
      const id = previous.source[previous.value]?.id;
      const same = deck.findIndex((card) => card.id === id);
      return same === -1 ? Math.min(previous.value, deck.length) : same;
    },
  });

  protected readonly total = computed(() => this.deck().length);
  protected readonly card = computed(() => this.deck()[this.index()]);
  /** A switch made on this card of a goal's look-through; the next card is in the goal's language again. */
  private readonly langOnCard = linkedSignal<
    string | undefined,
    StudyLang | undefined
  >({
    source: () => this.card()?.id,
    computation: () => undefined,
  });
  protected readonly text = computed(() => {
    const card = this.card();
    return card === undefined
      ? undefined
      : textIn(
          card,
          this.language.shown(card, {
            onCard: this.langOnCard(),
            goal: this.scope()?.goal.studyLang,
          }),
        );
  });
  protected readonly finished = computed(
    () => this.total() > 0 && this.index() >= this.total(),
  );
  protected readonly progress = computed(() =>
    this.total() === 0 ? 0 : Math.min(1, (this.index() + 1) / this.total()),
  );

  protected readonly editorHref = computed(() => {
    const card = this.card();
    const root = this.data.status()?.contentPath;
    return card === undefined || root === undefined
      ? null
      : vscodeLink(root, card.file);
  });

  private readonly vscode = viewChild<ElementRef<HTMLAnchorElement>>("vscode");

  constructor() {
    const release = inject(Keyboard).register((name) => this.onKey(name));
    inject(DestroyRef).onDestroy(release);
  }

  protected setOrder(order: FlipOrder | undefined): void {
    if (order === undefined || order === this.order()) return;
    this.order.set(order);
    this.restart();
  }

  /** A topic's look-through follows and changes the remembered choice; a goal's is about this card only. */
  protected switchLang(lang: StudyLang): void {
    if (this.scope() === undefined) this.language.remember(lang);
    else this.langOnCard.set(lang);
  }

  protected move(delta: number): void {
    this.index.update((index) => step(index, this.total(), delta));
  }

  /** Again from the first card; a shuffled look-through gets a new order. */
  protected restart(): void {
    if (this.order() === "shuffled")
      this.deck.set(shuffle(this.ordered(), Math.random));
    this.index.set(0);
  }

  private onKey(name: string): boolean {
    const heading = this.heading();
    if (heading === undefined) return false;
    switch (name) {
      case "ArrowRight":
      case "Space":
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
      case "s":
        this.setOrder(this.order() === "shuffled" ? "topic" : "shuffled");
        return true;
      case "r":
        this.restart();
        return true;
      case "l": {
        const text = this.text();
        if (text === undefined || this.card()?.translation === undefined)
          return false;
        this.switchLang(switched(text.lang));
        return true;
      }
      case "Shift+e":
        this.vscode()?.nativeElement.click();
        return this.vscode() !== undefined;
      case "Escape":
      case "o":
        void this.router.navigate(heading.back, {
          queryParams: heading.backQuery,
        });
        return true;
      default:
        return false;
    }
  }
}
