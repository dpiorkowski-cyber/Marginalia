---
description: Przegląd bezpieczeństwa bieżących zmian względem zasad z CLAUDE.md
---

Przejrzyj `git diff` (zmiany niezatwierdzone oraz commity od ostatniego tagu lub `main`) pod kątem sekcji "Bezpieczeństwo (zasady twarde)" w `CLAUDE.md`. Sprawdź w szczególności:

- czy każdy nowy `load` i każda nowa akcja wywołuje `requireUser` / `requireAdmin`,
- czy zapytania o `engagements`, `journal_entries` i `personal_tags` filtrują po `viewerId` lub widoczności `household`,
- czy `{@html}` jest używane wyłącznie z `renderMarkdown()`,
- czy nie ma sklejania SQL ze stringów, a zapytania FTS przechodzą przez `toFtsQuery()`,
- czy wejście użytkownika jest walidowane przez `zod`,
- czy nie wyciekają dane innych użytkowników przez endpointy autouzupełniania lub wyszukiwania,
- czy istnieją testy izolacji dla nowych zapytań.

Wynik: lista znalezisk (plik:linia, problem, scenariusz nadużycia, poprawka), posortowana od najpoważniejszych. Nie wprowadzaj zmian bez mojej zgody.
