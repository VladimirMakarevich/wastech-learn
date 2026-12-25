// What a browser host needs from core: the types, the schemas it validates server answers with, the
// message catalog, id generation and the search loader. The bundle compiler, `check` and the writers stay
// out: Shiki's grammars are imported dynamically there, and a bundler turns every one of them into a chunk
// of the app even when nothing calls the compiler.

export { LearnError, isLearnError } from "./errors.js";
export type { LearnErrorCode, LearnErrorDetails } from "./errors.js";

export { CARD_ID_PATTERN, CONTENT_LANGS, fieldPath } from "./schema/common.js";
export type { ContentLang } from "./schema/common.js";

export {
  FSRS_MODELS,
  UI_LANGUAGES,
  learnConfigSchema,
} from "./schema/config.js";
export type {
  DomainLimits,
  LearnConfig,
  SrsSettings,
  UiLanguage,
} from "./schema/config.js";

export {
  CARD_STATUSES,
  CARD_TYPES,
  GOAL_MODULE_STATUSES,
  GOAL_STATUSES,
} from "./schema/front-matter.js";
export type { GoalModuleStatus, GoalStatus } from "./schema/front-matter.js";
export type { CardStatus, CardType } from "./schema/front-matter.js";

export { RULE_IDS } from "./finding.js";
export type { Finding, FindingParams, RuleId, Severity } from "./finding.js";

export { goalFallbackInput, goalFallbacks } from "./goal-fallbacks.js";
export type { GoalFallbackInput, GoalFallbacks } from "./goal-fallbacks.js";

export type {
  Card,
  CardText,
  ContentModel,
  Diagram,
  Goal,
  GoalExercise,
  GoalModule,
  GoalTopicRef,
  ParsedContent,
  Topic,
  TopicDoc,
  TopicTranslation,
} from "./model.js";

export type {
  CardEntry,
  CardTranslationEntry,
  ContentBundle,
  DomainMeta,
  GlossaryTermMeta,
  GoalExerciseMeta,
  GoalMeta,
  GoalModuleMeta,
  GoalPhaseMeta,
  GoalTopicMeta,
  RubricItem,
  SummarySection,
  TopicMeta,
  TopicTranslationMeta,
} from "./bundle/types.js";

export { CATALOGS, formatFinding, formatMessage } from "./messages/format.js";
export type { MessageParams } from "./messages/format.js";
export type { MessageKey } from "./messages/en.js";

export {
  EVENT_KINDS,
  EVENT_VERSION,
  parseReviewEvent,
  reviewEventSchema,
} from "./schema/event.js";
export type {
  EventKind,
  ReviewEvent,
  ReviewEventParse,
} from "./schema/event.js";

export { newUlid } from "./id.js";
export type { RandomSource } from "./id.js";

export {
  INDEX_SECTIONS,
  SUMMARY_SECTIONS,
  LANGUAGE_SUMMARY_SECTIONS,
  TERM_KINDS,
} from "./template.js";
export type { SummarySectionName, TermKind } from "./template.js";

export { foldDiacritics, loadSearchIndex } from "./search/load.js";
export type {
  ContentSearchIndex,
  SearchFilters,
  SearchHit,
  SearchHitKind,
} from "./search/load.js";

export {
  APP_CARD_STATUSES,
  APP_TOPIC_STATUSES,
  CONTENT_WRITE_FAILURE_CODES,
  GIT_AREAS,
  GIT_BLOCK_REASONS,
  GIT_CHANGES,
  GIT_FAILURE_CODES,
  SYNC_AREAS,
  cardIdParamSchema,
  cardStatusBodySchema,
  commitMessageSchema,
  contentWriteAnswerSchema,
  emptyBodySchema,
  gitBlockSchema,
  gitEntrySchema,
  gitFailureSchema,
  gitStateSchema,
  gitSyncBodySchema,
  gitSyncResultSchema,
  goalExerciseBodySchema,
  goalFocusBodySchema,
  isSyncedArea,
  kebabParamSchema,
  parseAppBody,
  parseContentWriteAnswer,
  termRememberBodySchema,
  topicStatusBodySchema,
} from "./schema/app.js";
export type {
  AppCardStatus,
  AppTopicStatus,
  CardStatusBody,
  ContentWriteAnswer,
  ContentWriteFailureCode,
  GitArea,
  GitBlockReason,
  GitChange,
  GitEntry,
  GitFailure,
  GitFailureCode,
  GitState,
  GitSyncBody,
  GitSyncResult,
  GoalExerciseBody,
  GoalFocusBody,
  TopicStatusBody,
} from "./schema/app.js";

export { EDITABLE_KINDS, editableKind } from "./edit/editable.js";
export type { EditableKind } from "./edit/editable.js";
export type { CardEditDecision, LargeEdit } from "./edit/decision.js";
export {
  EDIT_MEANINGS,
  parseSourceSaveAnswer,
  sourceFileSchema,
  sourceSaveBodySchema,
} from "./schema/source.js";
export type {
  EditMeaning,
  LintFinding,
  SavedCard,
  SourceFile,
  SourceSaveAnswer,
  SourceSaveBody,
} from "./schema/source.js";

export { STUDY_LANGS, secondLang, shownLang } from "./study/lang.js";
export type { LangWishes, StudyLang } from "./study/lang.js";
