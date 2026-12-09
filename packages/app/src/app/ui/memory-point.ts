import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from "@angular/core";
import { memoryOpacity } from "./memory";

/**
 * One review item as a solid point whose opacity is its retrievability; a new item is an outline. A planned
 * topic of a goal, which has no cards yet, is a dashed ring: unlike "new", there is nothing to review.
 */
@Component({
  selector: "wl-memory-point",
  template: "",
  host: {
    class: "pt",
    "[class.sm]": "size() === 'small'",
    "[class.new]": "retrievability() === null && !planned()",
    "[class.planned]": "planned()",
    "[class.cur]": "current()",
    "[style.--r]": "opacity()",
  },
  // Here, not in the global sheet: only the lazily loaded goal screens draw a planned point.
  styles: `
    :host(.planned)::before {
      background: transparent;
      border: 1.5px dashed var(--memory);
      opacity: 0.55;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemoryPoint {
  readonly retrievability = input.required<number | null>();
  readonly size = input<"regular" | "small">("regular");
  readonly current = input(false);
  readonly planned = input(false);
  protected readonly opacity = computed(() =>
    memoryOpacity(this.retrievability()).toFixed(2),
  );
}
