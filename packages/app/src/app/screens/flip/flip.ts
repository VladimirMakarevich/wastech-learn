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
import type { CardEntry } from "@wastech-learn/core";
import { AppData } from "../../data/app-data";
import { BundleHtml } from "../../html/bundle-html";
import type { ClozeView } from "../../html/cloze";
import { I18n } from "../../i18n/i18n";
import { TPipe } from "../../i18n/t.pipe";
import { Keyboard } from "../../keys/keyboard";
import { vscodeLink } from "../../shell/vscode";
import { Icon } from "../../ui/icon";
import { Segmented, type Segment } from "../../ui/segmented";
import {
  flipCards,
  keepOrder,
  shuffle,
  step,
  type FlipOrder,
} from "./flip-model";

/** No card has gap 0, so every gap reads as filled text: the whole answer is on screen at once. */
const ALL_GAPS_OPEN: ClozeView = { asked: 0, revealed: true };

/**
 * A quick look through a topic's cards before an interview or an exam: one card at a time with its
 * question and answer together, in the topic's order or shuffled. It is reading, not recall, so it writes
 * nothing: no event reaches the log and the schedule stays exactly as it was.
 */
@Component({
  selector: "wl-flip",
  imports: [RouterLink, TPipe, BundleHtml, Icon, Segmented],
  templateUrl: "./flip.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Flip {
  readonly domain = input.required<string>();
  readonly topic = input.required<string>();

  protected readonly data = inject(AppData);
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  protected readonly clozeView = ALL_GAPS_OPEN;

  protected readonly meta = computed(() => {
    const path = `${this.domain()}/${this.topic()}`;
    return this.data
      .bundle()
      ?.topics.find((candidate) => candidate.path === path);
  });

  protected readonly topicLink = computed(() => [
    "/topic",
    this.domain(),
    this.topic(),
  ]);

  /** The topic's cards in its own order; a reload of the content keeps the look-through going. */
  private readonly ordered = computed((): readonly CardEntry[] => {
    const meta = this.meta();
    const bundle = this.data.bundle();
    return meta === undefined || bundle === undefined
      ? []
      : flipCards(meta, bundle.cards);
  });

  protected readonly order = linkedSignal<string, FlipOrder>({
    source: () => `${this.domain()}/${this.topic()}`,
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
    if (this.meta() === undefined) return false;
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
      case "Shift+e":
        this.vscode()?.nativeElement.click();
        return this.vscode() !== undefined;
      case "Escape":
      case "o":
        void this.router.navigate(this.topicLink());
        return true;
      default:
        return false;
    }
  }
}
