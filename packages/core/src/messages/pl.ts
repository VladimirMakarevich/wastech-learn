import { cliPl } from "./cli-pl.js";
import type { MessageKey } from "./en.js";
import type { Message } from "./types.js";

export const pl: Readonly<Record<MessageKey, Message>> = {
  "finding.front-matter-missing":
    "Brak front matter: zacznij plik od bloku ---",
  "finding.front-matter-yaml":
    "Front matter to niepoprawny YAML: popraw składnię",
  "finding.front-matter-schema":
    "Pole front matter {field} jest puste lub niepoprawne",
  "finding.section-missing": "Brak sekcji ## {section}: dodaj ją",
  "finding.topic-file-missing":
    "Temat nie ma pliku {name}: dodaj go obok index.md",
  "finding.topic-missing":
    "Karta jest poza tematem: brak content/{topic}/index.md lub jest niepoprawny",
  "finding.goal-missing":
    "Moduł jest poza celem: brak goals/{goal}/index.md lub jest niepoprawny",
  "finding.goal-phase-unknown":
    "Fazy {phase} nie ma wśród faz celu: dodaj ją w index.md lub zmień fazę modułu",
  "finding.goal-module-duplicate":
    "{other} ma ten sam numer lub id: zmień nazwę jednego z dwóch plików",
  "finding.goal-module-unlisted":
    "Modułu nie ma w ## Modules w {index}: dodaj do niego link",
  "finding.goal-module-link-missing":
    "{link} w ## Modules nie prowadzi do pliku: popraw link lub dodaj moduł",
  "finding.goal-focus-multiple":
    "W centrum uwagi jest już {goal}: zostaw focus: true w jednym aktywnym celu",
  "finding.goal-focus-inactive":
    "focus działa tylko w aktywnym celu, a ten ma status {status}: usuń go lub ustaw cel jako aktywny",
  "finding.term-row-invalid":
    "Wiersz nie jest terminem: komórka {cell} jest pusta lub nieznana",
  "finding.term-duplicate":
    "Ten termin jest już w wierszu {line}: zostaw jeden wiersz",
  "finding.term-card-unknown":
    "{id} nie jest fiszką tego tematu: popraw link albo wyczyść komórkę Card",
  "finding.term-definition-long": {
    count: "count",
    one: "Definicja ma {count} słowo, limit {limit}",
    few: "Definicja ma {count} słowa, limit {limit}",
    many: "Definicja ma {count} słów, limit {limit}",
    other: "Definicja ma {count} słowa, limit {limit}",
  },
  "finding.question-words": {
    count: "count",
    one: "Pytanie ma {count} słowo, limit dla {type} to {limit}",
    few: "Pytanie ma {count} słowa, limit dla {type} to {limit}",
    many: "Pytanie ma {count} słów, limit dla {type} to {limit}",
    other: "Pytanie ma {count} słowa, limit dla {type} to {limit}",
  },
  "finding.answer-words": {
    count: "count",
    one: "Odpowiedź ma {count} słowo, limit dla {type} to {limit}",
    few: "Odpowiedź ma {count} słowa, limit dla {type} to {limit}",
    many: "Odpowiedź ma {count} słów, limit dla {type} to {limit}",
    other: "Odpowiedź ma {count} słowa, limit dla {type} to {limit}",
  },
  "finding.answer-points": {
    count: "count",
    one: "Odpowiedź ma {count} punkt, limit dla {type} to {limit}",
    few: "Odpowiedź ma {count} punkty, limit dla {type} to {limit}",
    many: "Odpowiedź ma {count} punktów, limit dla {type} to {limit}",
    other: "Odpowiedź ma {count} punktu, limit dla {type} to {limit}",
  },
  "finding.rubric-missing": "Karta {type} potrzebuje sekcji ## Rubric",
  "finding.rubric-items": {
    count: "count",
    one: "Rubryka ma {count} punkt, limit to {limit}",
    few: "Rubryka ma {count} punkty, limit to {limit}",
    many: "Rubryka ma {count} punktów, limit to {limit}",
    other: "Rubryka ma {count} punktu, limit to {limit}",
  },
  "finding.rubric-required":
    "Rubryka nie ma punktu obowiązkowego: oznacz co najmniej jeden znakiem (!)",
  "finding.code-lines": {
    count: "count",
    one: "Blok kodu ma {count} linię, limit to {limit}",
    few: "Blok kodu ma {count} linie, limit to {limit}",
    many: "Blok kodu ma {count} linii, limit to {limit}",
    other: "Blok kodu ma {count} linii, limit to {limit}",
  },
  "finding.code-width": {
    count: "count",
    one: "Linia kodu ma {count} znak, limit to {limit}",
    few: "Linia kodu ma {count} znaki, limit to {limit}",
    many: "Linia kodu ma {count} znaków, limit to {limit}",
    other: "Linia kodu ma {count} znaku, limit to {limit}",
  },
  "finding.cloze-gaps":
    "Cloze {variant} ukrywa fragmentów: {count}; zostaw jeden na wariant",
  "finding.cloze-variants": {
    count: "count",
    one: "Karta cloze ma {count} wariant, oczekiwano od 1 do {limit}",
    few: "Karta cloze ma {count} warianty, oczekiwano od 1 do {limit}",
    many: "Karta cloze ma {count} wariantów, oczekiwano od 1 do {limit}",
    other: "Karta cloze ma {count} wariantu, oczekiwano od 1 do {limit}",
  },
  "finding.cloze-unclosed": {
    count: "count",
    one: "{count} luka cloze nie jest zamknięta }}: zamknij ją",
    few: "{count} luki cloze nie są zamknięte }}: zamknij je",
    many: "{count} luk cloze nie jest zamkniętych }}: zamknij je",
    other: "{count} luki cloze nie jest zamkniętej }}: zamknij je",
  },
  "finding.vocab-lang-pair": "Karta vocab potrzebuje langPair we front matter",
  "finding.vocab-example":
    "W odpowiedzi brak przykładowego zdania: dodaj je kursywą",
  "finding.id-unique": "id {id} jest już użyte w {other}",
  "finding.diagram-svg-missing":
    "Obok źródła nie ma SVG: uruchom wastech-learn render",
  "finding.diagram-stale":
    "SVG jest starsze niż {source}: uruchom wastech-learn render",
  "finding.summary-link":
    "W Sources brak linku do sekcji ../summary.md#: dodaj go",
  "finding.active-edit":
    "{section} aktywnej karty zmieniono w {percent}%: jeśli zmienił się sens, przenieś ją do retired i dodaj nową",
  "finding.translation-lang":
    "@{lang} nie jest tu drugim językiem: ru tworzy parę z en, a tematy lang-* pary nie mają",
  "finding.translation-section":
    "Sekcji ## {section} nie ma w drugim tekście: zmień jej nazwę albo ją usuń",
  "finding.translation-incomplete":
    "Oba teksty mają różne części: brakuje ## {section}, dodaj ją albo usuń parę",
  "finding.translation-cloze":
    "Luki cloze różnią się od głównego pytania: użyj {expected}",
  "finding.translation-rubric":
    "Rubryki się różnią: potrzebna ta sama liczba punktów i (!) przy tych samych punktach",
  "finding.translation-behind":
    "Od ostatniego commita zmienił się tylko tekst {changed}, a {behind} nie: sprawdź, czy sens jest ten sam",
  "finding.card-id-changed":
    "id zostaje {id}: pod nim jest zapisana historia powtórek karty",
  "finding.preset-invalid":
    "To nie jest poprawny config wastech-mdlint: skopiuj preset z CLI",
  "finding.preset-drift":
    "Reguła presetu {rule} (nr {position}) zniknęła lub się zmieniła: przywróć ją z presetu CLI",

  "finding.diagram-render":
    "Mermaid nie zdołał wyrenderować tego źródła: {detail}",
  "finding.package-card":
    "Kandydat {card} nie ma pola {field} albo jest ono niepoprawne: popraw je w pakiecie",
  "finding.package-material":
    "Wiersz materiałów nie ma pola {field} albo jest ono niepoprawne: popraw wiersz tabeli",
  "finding.package-term":
    "Wiersz słowniczka nie ma pola {field} albo jest ono niepoprawne: popraw wiersz tabeli",
  "finding.package-summary-section":
    "Sekcji summary {section} nie ma w szablonie: zmień jej nazwę albo ją usuń",
  "count.files": {
    count: "count",
    one: "{count} plik",
    few: "{count} pliki",
    many: "{count} plików",
    other: "{count} pliku",
  },
  "count.errors": {
    count: "count",
    one: "{count} błąd",
    few: "{count} błędy",
    many: "{count} błędów",
    other: "{count} błędu",
  },
  "count.warnings": {
    count: "count",
    one: "{count} ostrzeżenie",
    few: "{count} ostrzeżenia",
    many: "{count} ostrzeżeń",
    other: "{count} ostrzeżenia",
  },
  "count.topics": {
    count: "count",
    one: "{count} temat",
    few: "{count} tematy",
    many: "{count} tematów",
    other: "{count} tematu",
  },
  "count.cards": {
    count: "count",
    one: "{count} karta",
    few: "{count} karty",
    many: "{count} kart",
    other: "{count} karty",
  },

  "error.path-outside-content": "{subject} leży poza repozytorium treści",
  "error.request-id-reused":
    "requestId {subject} został już użyty dla innego wywołania",
  "error.item-not-active": "{subject} nie jest review item aktywnej karty",
  "error.topic-exists": "Temat {subject} już istnieje",
  "error.topic-not-found": "Temat {subject} nie istnieje",
  "error.card-not-found": "Nie ma karty o id {subject}",
  "error.package-not-found": "Pod ścieżką {subject} nie ma learning package",
  "error.nothing-to-undo": "Nie ma oceny z tego urządzenia do cofnięcia",
  "error.nothing-to-restore":
    "Karta {subject} nie została usunięta od ostatniego commitu - nie ma czego przywracać",
  "error.content-changed":
    "{subject} zmienił się podczas przygotowania zapisu; nic nie zapisano",
  "error.source-not-found":
    "{subject} nie jest plikiem tematu ani karty, który można edytować w aplikacji",
  "error.search-index-invalid":
    "Indeks wyszukiwania w content bundle jest nieczytelny dla tej wersji",
  "error.id-unavailable":
    "Nie udało się utworzyć nowego id: źródło losowości lub zegar dały {subject}",
  "error.goal-not-found": "Cel {subject} nie istnieje",
  "error.module-not-found": "Modułu {subject} nie ma w tym celu",
  "error.goal-inactive":
    "Cel {subject} nie jest aktywny, więc nie może być w fokusie; fokus został tam, gdzie był",
  "error.term-not-found": "Terminu {subject} nie ma w słowniczku tematu",
  "error.term-has-card": "Termin {subject} ma już fiszkę; nic nie zapisano",
  "error.exercise-changed":
    "Zadania modułu {subject} zmieniły się w pliku; nic nie zapisano",
  "error.input-invalid": "Pole wejścia {field} jest niepoprawne",
  "error.tool-unknown": "Nie ma narzędzia o nazwie {subject}",
  "error.config-invalid": "{file}: pole {field} jest niepoprawne",
  "error.config-json": "{file} to niepoprawny JSON",
  "hint.config-json": "Popraw składnię pliku i wywołaj ponownie",
  "error.event-invalid":
    "Zdarzenie powtórki ma niepoprawne pole {field}; nic nie zapisano",
  "error.repository-not-found":
    "W folderze treści, z którym uruchomiono serwer, nie ma {file}",
  "error.io-failed": "Nie można odczytać ani zapisać {file}",
  "error.render-failed": "Renderowanie {file} nie powiodło się",
  "error.scheduler-unsupported":
    "learn.config.json wskazuje inny scheduler niż {expected}",
  "error.unexpected": "Nieoczekiwany błąd: {detail}",

  "hint.path-outside-content":
    "Podaj ścieżkę względem katalogu głównego repozytorium, bez .. i linków prowadzących na zewnątrz",
  "hint.request-id-reused":
    "Dla zmienionego wywołania użyj nowego requestId; powtarzaj id tylko z tym samym wejściem",
  "hint.item-not-active":
    "Bierz review items z quiz_next: szkice i karty retired nie są powtarzane",
  "hint.topic-exists":
    "Uzupełniaj go przez add_cards, save_summary i save_materials",
  "hint.topic-not-found":
    "Najpierw utwórz go przez create_topic albo znajdź jego <domain>/<topic> przez search",
  "hint.card-not-found": "Znajdź id karty przez search",
  "hint.package-not-found":
    "Podaj ścieżkę pliku w inbox/, na przykład inbox/topic.md",
  "hint.nothing-to-undo":
    "Tu można cofnąć tylko oceny zapisane przez record_review na tym urządzeniu",
  "hint.nothing-to-restore":
    "Usunięcie można cofnąć tylko przed commitem; potem plik zostaje w historii git",
  "hint.content-changed":
    "Ktoś w tym czasie zapisał plik: wywołaj narzędzie ponownie, by oprzeć się na nowym tekście",
  "hint.source-not-found":
    "Otwórz plik z tematu lub karty widocznych w aplikacji",
  "hint.search-index-invalid":
    "Przebuduj bundle poleceniem wastech-learn build albo uruchom ponownie wastech-learn serve",
  "hint.id-unavailable":
    "Sprawdź zegar komputera i wywołaj ponownie; jeśli to się powtórzy, to błąd wastech-learn",
  "hint.goal-not-found":
    "Podaj nazwę folderu celu w goals/; aktywne cele wymienia goal_status",
  "hint.module-not-found":
    "Weź id modułu z goal_status albo z nazwy jego pliku - część po NN-",
  "hint.goal-inactive": "Najpierw ustaw celowi status active, potem fokus",
  "hint.term-not-found":
    "Najpierw dodaj termin przez save_terms albo weź jego pisownię ze słowniczka",
  "hint.term-has-card":
    "Fiszka jest w komórce Card terminu; popraw ją przez update_card",
  "hint.exercise-changed":
    "Wywołaj ponownie goal_status i użyj aktualnej pozycji i tekstu zadania",
  "hint.input-invalid": "Popraw to pole i wywołaj narzędzie ponownie",
  "hint.tool-unknown": "Pobierz listę narzędzi, by zobaczyć, co oferuje serwer",
  "hint.config-invalid": "Popraw wartość w pliku i wywołaj ponownie",
  "hint.event-invalid": "Sprawdź ocenę i review item, potem wywołaj ponownie",
  "hint.repository-not-found":
    "Uruchom serwer z --content wskazującym repozytorium treści",
  "hint.io-failed": "Sprawdź, czy plik istnieje i można do niego pisać",
  "hint.render-failed":
    "Sprawdź, czy npx może uruchomić mermaid-cli na tym komputerze, i wywołaj ponownie",
  "hint.scheduler-unsupported":
    "Ustaw srs.scheduler na wersję dostarczaną z frameworkiem albo zaktualizuj framework",
  "hint.unexpected":
    "Nic nie zapisano; opisz autorowi frameworka, co do tego doprowadziło",
  ...cliPl,
};
