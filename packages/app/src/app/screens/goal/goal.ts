import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  DestroyRef,
  type ElementRef,
  Injector,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import type { GoalExerciseMeta } from "@wastech-learn/core";
import { AppData } from "../../data/app-data";
import { CardActions } from "../../data/card-actions";
import { Library } from "../../data/library";
import { percent } from "../../format/duration";
import { BundleHtml } from "../../html/bundle-html";
import { I18n } from "../../i18n/i18n";
import { translateGoal, type GoalMessageKey } from "./goal-messages";
import { GoalTPipe } from "./goal-t.pipe";
import { Keyboard } from "../../keys/keyboard";
import { vscodeLink } from "../../shell/vscode";
import { MemoryPoint } from "../../ui/memory-point";
import { Toasts } from "../../ui/toast";
import { goalScope } from "../../session/goal-scope";
import { glossaryRows } from "../glossary/glossary-model";
import {
  coverageText,
  exerciseBody,
  focusAction,
  forecastText,
  goalHasCards,
  goalView,
  horizonText,
  memoryText,
  moduleHasCards,
  moveSelection,
  selectedModule,
  stepsText,
  topicStateText,
  type ModuleView,
  type TopicView,
} from "./goal-model";

/**
 * One goal, the Roadmap: where it stands and what comes next on top, the modules by phase with a memory
 * point per topic below, and the chosen module in a panel beside them. Of the plan the screen changes only
 * the ticks of the exercises and the focus, through the server; a planned topic is captured in Claude Code,
 * so the screen hands over the command instead of capturing.
 */
@Component({
  selector: "wl-goal",
  imports: [RouterLink, GoalTPipe, BundleHtml, MemoryPoint],
  templateUrl: "./goal.html",
  styleUrl: "./goal.css",
  // The panel styles the bundle's rendered exercise HTML, which carries no scoping attribute; every
  // selector in the sheet starts with a class of this screen, so nothing leaks while it is loaded.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Goal {
  readonly slug = input.required<string>();
  /** `?module=`: the module to open on, as a quick look of it links back. */
  readonly module = input<string | undefined>(undefined);

  protected readonly data = inject(AppData);
  private readonly library = inject(Library);
  protected readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);
  private readonly actions = inject(CardActions);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly vscode =
    viewChild<ElementRef<HTMLAnchorElement>>("moduleVscode");

  private readonly meta = computed(() =>
    this.data.bundle()?.goals?.find((goal) => goal.slug === this.slug()),
  );

  protected readonly view = computed(() => {
    const goal = this.meta();
    const snapshot = this.library.snapshot();
    return goal === undefined || snapshot === undefined
      ? undefined
      : goalView(snapshot, goal);
  });

  /** The module the learner picked, or the link asked for; another goal opens on its own default again. */
  private readonly requested = linkedSignal<
    { readonly slug: string; readonly module: string | undefined },
    string | undefined
  >({
    source: () => ({ slug: this.slug(), module: this.module() }),
    computation: ({ module }) => module,
  });

  protected readonly selected = computed(() => {
    const view = this.view();
    return view === undefined
      ? undefined
      : selectedModule(view, this.requested());
  });

  /** A session or a quick look of the module on screen; `null` when it has nothing to review. */
  protected readonly moduleScope = computed(() => {
    const module = this.selected();
    return module === undefined || !moduleHasCards(module)
      ? null
      : { module: module.id };
  });

  /** Whether the goal, or the module on the panel, has terms in its topics' glossaries to look through. */
  protected readonly goalHasTerms = computed(() => this.hasTerms(undefined));
  protected readonly moduleHasTerms = computed(() => {
    const module = this.selected();
    return module !== undefined && this.hasTerms(module.id);
  });

  private hasTerms(moduleId: string | undefined): boolean {
    const bundle = this.data.bundle();
    const scope = goalScope(bundle?.goals, this.slug(), moduleId);
    return (
      scope !== undefined &&
      glossaryRows(bundle?.topics ?? [], scope.topics).length > 0
    );
  }

  protected readonly goalReviewable = computed(() => {
    const view = this.view();
    return view !== undefined && goalHasCards(view);
  });

  private readonly timeZone = computed(
    () => this.library.snapshot()?.context.config.timezone ?? "UTC",
  );

  protected readonly facts = computed(() => {
    const view = this.view();
    if (view === undefined) return "";
    const lang = this.i18n.lang();
    return [
      coverageText(lang, view.progress.coverage),
      memoryText(lang, view.progress),
      horizonText(lang, view.progress.horizonStart, this.timeZone()),
    ]
      .filter((part) => part !== null)
      .join(" · ");
  });

  protected readonly forecast = computed(() => {
    const view = this.view();
    return view === undefined
      ? null
      : forecastText(this.i18n.lang(), view.progress, this.timeZone());
  });

  protected readonly steps = computed(() => {
    const view = this.view();
    return view === undefined ? [] : stepsText(this.i18n.lang(), view);
  });

  protected readonly goalHref = computed(() => {
    const root = this.data.status()?.contentPath;
    const goal = this.meta();
    return root === undefined || goal === undefined
      ? null
      : vscodeLink(root, goal.file);
  });

  protected readonly moduleHref = computed(() => {
    const root = this.data.status()?.contentPath;
    const module = this.selected();
    return root === undefined || module === undefined
      ? null
      : vscodeLink(root, module.file);
  });

  /**
   * The write on its way, an exercise as `<module>:<index>` or `focus`: its control waits for the answer so
   * a second click does not race the first.
   */
  protected readonly pending = signal<string | null>(null);

  protected readonly focusAction = computed(() => {
    const goal = this.meta();
    return goal === undefined ? null : focusAction(goal);
  });

  /** The goal is gone from a loaded bundle: removed or renamed while the screen was open. */
  protected readonly missing = computed(
    () => this.data.bundle() !== undefined && this.meta() === undefined,
  );

  private tg(
    key: GoalMessageKey,
    params?: Parameters<typeof translateGoal>[2],
  ): string {
    return translateGoal(this.i18n.lang(), key, params);
  }

  constructor() {
    const release = inject(Keyboard).register((name) => this.onKey(name));
    inject(DestroyRef).onDestroy(release);
  }

  protected select(id: string): void {
    this.requested.set(id);
  }

  protected moduleFacts(module: ModuleView): string {
    const lang = this.i18n.lang();
    return [
      module.coverage.total === 0 ? null : coverageText(lang, module.coverage),
      module.exercises.length === 0
        ? null
        : this.tg("goal.exercises", {
            done: module.exercisesDone,
            count: module.exercises.length,
          }),
    ]
      .filter((part) => part !== null)
      .join(" · ");
  }

  protected moduleMemory(module: ModuleView): string {
    return memoryText(this.i18n.lang(), module) ?? "";
  }

  protected topicState(topic: TopicView): string {
    const now = this.library.snapshot()?.now.getTime() ?? 0;
    return topicStateText(this.i18n.lang(), topic, now);
  }

  protected topicPercent(topic: TopicView): string | null {
    return topic.retrievability === null
      ? null
      : percent(this.i18n.lang(), topic.retrievability);
  }

  protected exerciseState(exercise: GoalExerciseMeta): string {
    if (!exercise.done) return this.tg("goal.exercise-open");
    if (exercise.doneOn === null) return this.tg("goal.exercise-done-undated");
    return this.tg("goal.exercise-done", {
      date: this.i18n.date(
        Date.parse(`${exercise.doneOn}T12:00:00Z`),
        { day: "numeric", month: "short" },
        "UTC",
      ),
    });
  }

  /**
   * Ticks or unticks one exercise, named by its place and the text on screen. Whatever the answer, the
   * screen then reads the rebuilt content: after a refusal the box goes back to what the file says.
   */
  protected async toggleExercise(
    module: ModuleView,
    index: number,
    exercise: GoalExerciseMeta,
    event: Event,
  ): Promise<void> {
    const box = event.target as HTMLInputElement;
    const goal = this.meta();
    if (goal === undefined || this.pending() !== null) {
      box.checked = exercise.done;
      return;
    }
    this.pending.set(`${module.id}:${String(index)}`);
    try {
      const done = await this.actions.setExercise(
        goal.slug,
        exerciseBody(module.id, index, exercise, box.checked),
      );
      if (!done) box.checked = exercise.done;
      await this.data.refreshContent();
    } finally {
      this.pending.set(null);
    }
  }

  protected async setFocus(focus: boolean): Promise<void> {
    const goal = this.meta();
    if (goal === undefined || this.pending() !== null) return;
    this.pending.set("focus");
    try {
      const done = await this.actions.setFocus(goal.slug, focus);
      if (done)
        this.toasts.show(
          this.tg(focus ? "goal.focus-set-done" : "goal.focus-unset-done"),
        );
      await this.data.refreshContent();
    } finally {
      this.pending.set(null);
    }
  }

  /** The app never captures: the command goes to the clipboard for Claude Code, or onto the screen if that fails. */
  protected async copy(command: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(command);
      this.toasts.show(this.tg("goal.copied"));
    } catch {
      this.toasts.show(this.tg("goal.copy-failed", { command }));
    }
  }

  /**
   * The arrows walk the modules only from the list or from nowhere in particular; on a panel link or an
   * open note they keep scrolling the page, as everywhere else.
   */
  private arrowsWalkModules(): boolean {
    const active = document.activeElement;
    return (
      active === null ||
      active === document.body ||
      active.closest(".goal-phases") !== null
    );
  }

  private onKey(name: string): boolean {
    const view = this.view();
    if (view === undefined) return false;
    if (
      (name === "ArrowUp" || name === "ArrowDown") &&
      this.arrowsWalkModules()
    ) {
      const next = moveSelection(
        view,
        this.selected()?.id,
        name === "ArrowUp" ? -1 : 1,
      );
      if (next === undefined) return false;
      this.requested.set(next);
      afterNextRender(
        () => {
          document
            .querySelector<HTMLElement>(`[data-module="${CSS.escape(next)}"]`)
            ?.focus();
        },
        { injector: this.injector },
      );
      return true;
    }
    const scope = this.moduleScope();
    if ((name === "r" || name === "f") && scope !== null) {
      void this.router.navigate(
        name === "r" ? ["/review"] : ["/goal", view.goal.slug, "flip"],
        {
          queryParams:
            name === "r" ? { goal: view.goal.slug, ...scope } : scope,
        },
      );
      return true;
    }
    if (name === "Shift+e") {
      this.vscode()?.nativeElement.click();
      return true;
    }
    return false;
  }
}
