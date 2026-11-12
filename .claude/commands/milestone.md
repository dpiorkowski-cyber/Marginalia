---
description: Zaplanuj i zrealizuj kolejny (lub wskazany) kamień milowy z ROADMAP
argument-hint: [np. M2]
---

1. Przeczytaj `CLAUDE.md`, `docs/ROADMAP.md` oraz dokumenty, których dotyczy kamień milowy (`SPEC`, `DATA_MODEL`, `ARCHITECTURE`).
2. Wybierz kamień milowy: $ARGUMENTS (jeśli pusty, pierwszy z nieodhaczonymi punktami).
3. Przedstaw krótki plan: lista plików do utworzenia lub zmiany, migracje, testy. Zatrzymaj się i poczekaj na moją akceptację.
4. Po akceptacji realizuj punkt po punkcie. Po każdym punkcie: `npm run check && npm run lint && npm run test`, odhaczenie checkboxa w ROADMAP i commit (Conventional Commits).
5. Nie wychodź poza zakres kamienia. Pomysły dopisz do "Pomysły / później".
6. Na koniec: podsumowanie, jak ręcznie sprawdzić efekt, i lista decyzji dopisanych do `docs/DECISIONS.md`.
