# Autopilot - praca w chmurze bez Twojego PC

Autopilot to cykliczne zadanie Claude Code w chmurze (scheduled task). Co kilka godzin klonuje repo
`dpiorkowski-cyber/marginalia`, sprawdza przełącznik `autopilot.yml` na `main` i, jeśli jest włączony,
kontynuuje bieżącą fazę na jej gałęzi, zapisując postęp w `docs/HANDOFF.md`.

**Fazy:** faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N` (np. M3 -> `phase-3`).
Autopilot realizuje wyłącznie plan z sekcji "Zatwierdzony plan" w `docs/HANDOFF.md`. Bez niego zapisuje
propozycję planu, ustawia `status: blocked` i kończy. Merge i push na `main` robi tylko autor.

## Co warto wiedzieć
- Tokeny są wspólne z lokalnym Claude Code. Po wyczerpaniu limitu przebieg jest odrzucany, następny cykl rusza po resecie.
- Przebieg z `enabled: false` kończy się od razu, ale zużywa odrobinę limitu. Na dłuższe przerwy: **Pause**.
- W chmurze nie ma: Dockera (`docker compose`), Tailscale i adresu `*.ts.net`, prawdziwej bazy `data/`
  i pliku `.env` autora, ręcznych testów w przeglądarce i na telefonie. Autopilot pracuje w trybie
  testowym (niżej), a kroki wymagające tych zasobów wpisuje do "Blokery".
- **Tryb testowy:** projekt nie ma zewnętrznych usług ani kluczy API, więc nie potrzebuje mocków. Testy
  działają na SQLite `:memory:`, serwer dev na testowej bazie `./data/marginalia.db` (tworzonej przez
  setup script) z kontem testowym.
- Ochronę `main` wymuś regułą w GitHubie, nie tylko promptem.
- `.claude/settings.json` pozwala na `git push origin phase-…` bez pytania; push na `main` zawsze wymaga zgody.

## Jednorazowa konfiguracja

### 1. Dostęp do repo
GitHub -> Settings -> Applications -> Claude -> Configure -> dodaj `dpiorkowski-cyber/marginalia` do listy repozytoriów.

### 2. Ochrona `main`
Repo -> **Settings -> Rules -> Rulesets -> New branch ruleset**:
- Name `protect-main`, Enforcement **Active**, Target **Include default branch**
- Zaznacz: **Restrict deletions**, **Block force pushes**, **Require a pull request before merging**
- Bypass list pusta

Uwaga: od tej chwili także autor wprowadza zmiany na `main` przez PR (np. przełączenie `autopilot.yml`).

### 3. Środowisko w chmurze
[claude.ai/code](https://claude.ai/code) -> wybór środowiska -> nowe środowisko `Marginalia`:
- **Network access:** Trusted
- **Setup script** (Node 24 jest wymagany: `engineStrict` w `pnpm-workspace.yaml`; pnpm przez corepack):
  ```bash
  node -v | grep -q '^v24\.' || { npm install -g n && n 24 && hash -r; }
  corepack enable && pnpm install --frozen-lockfile && pnpm db:migrate && pnpm db:seed
  ```
- **Environment variables** (wyłącznie wartości testowe; projekt nie ma sekretów):
  ```
  DATABASE_PATH=./data/marginalia.db
  ORIGIN=http://localhost:7227
  HOST=127.0.0.1
  PORT=7228
  COOKIE_SECURE=false
  BACKUP_DIR=./data/backups
  ```

### 4. Zadanie cykliczne
[claude.ai/code/routines](https://claude.ai/code/routines) -> **New**:
- Name `Marginalia autopilot`, Repository `dpiorkowski-cyber/marginalia`, Environment `Marginalia`
- Trigger: Schedule -> Daily, potem edycja -> Custom -> `0 */6 * * *`
- Connectors: usuń wszystkie

```text
Jesteś autopilotem projektu Marginalia i pracujesz bez nadzoru. Nikt nie odpowie na pytania.

1. Wykonaj git fetch origin i przeczytaj autopilot.yml z gałęzi main (git show origin/main:autopilot.yml). Jeśli enabled nie jest true, zakończ natychmiast, bez żadnych zmian i commitów.
2. Odczytaj z autopilot.yml pole branch. Wykonaj: git checkout <branch>, git pull.
3. Przeczytaj docs/HANDOFF.md. Jeśli status to phase-complete albo blocked, zakończ bez zmian.
4. Przeczytaj CLAUDE.md, docs/ARCHITECTURE.md, kamień milowy MN w docs/ROADMAP.md (N = pole phase w HANDOFF.md, np. phase: 3 -> M3) oraz dokumenty, których dotyczy (docs/SPEC.md, docs/DATA_MODEL.md).
5. Jeśli w HANDOFF.md nie ma sekcji "Zatwierdzony plan" dla tej fazy: zapisz propozycję planu w sekcji "Proponowany plan", ustaw status: blocked z blokerem "plan czeka na akceptację autora", zrób commit i push na <branch>, zakończ. Nie pisz kodu.
6. Wykonaj zadanie z sekcji "Następny krok", a potem kolejne punkty zatwierdzonego planu, w rozsądnym zakresie na jedną sesję. Po każdym punkcie: pnpm check && pnpm lint && pnpm test, odhaczenie checkboxa w docs/ROADMAP.md, aktualizacja docs/HANDOFF.md, commit (Conventional Commits).
7. Zasady:
   - pracuj w trybie testowym: Docker, Tailscale, prawdziwa baza data/ i plik .env autora nie są dostępne;
   - testy i lint przed każdym commitem; zadanie nie jest skończone, jeśli któraś komenda zwraca błąd;
   - pushuj wyłącznie na gałąź <branch>; nigdy na main, nigdy nie mergeuj, nie otwieraj PR do main;
   - nie zmieniaj autopilot.yml, CLAUDE.md, docs/SPEC.md, docs/DATA_MODEL.md, .claude/, plików .env*, katalogu data/ ani zastosowanych migracji w drizzle/ (nowe migracje tylko przez pnpm db:generate);
   - jeśli kod i dokumentacja się rozjeżdżają albo plan nie rozstrzyga sprawy, wpisz to do "Blokery / do sprawdzenia przez autora" i pomiń ten wątek zamiast zgadywać;
   - kroki wymagające zasobów autora wpisz do "Blokery / do sprawdzenia przez autora" zamiast je obchodzić;
   - nie wychodź poza zakres kamienia; pomysły dopisz do "Pomysły / później" w ROADMAP;
   - nie zaczynaj kolejnej fazy.
8. Gdy faza jest skończona w zakresie możliwym bez zasobów autora, ustaw w HANDOFF.md status: phase-complete i wypisz w "Do ręcznego sprawdzenia przed merge do main", co autor ma sprawdzić ręcznie.
9. Na koniec zaktualizuj docs/HANDOFF.md (updated, Ostatnia sesja, Następny krok, Blokery), zrób commit i push na <branch>.
```

### 5. Test
**Run now** przy `enabled: false` -> przebieg kończy się bez commitów. Potem **Pause**.

## Jednorazowe uruchomienie o konkretnej godzinie
Przed wyjściem: aktualizacja `docs/HANDOFF.md`, commit, push gałęzi fazy.
Gdy skończyły się tokeny w połowie: `git add -A && git commit -m "WIP: przerwane" && git push`.
Zadanie: routines -> New -> `dpiorkowski-cyber/marginalia`, Environment `Marginalia`, trigger **Schedule -> One-time**, prompt:

```text
Pracujesz bez nadzoru nad projektem Marginalia. Nikt nie odpowie na pytania.

PRZYGOTOWANIE
0. Jeśli brakuje zależności, uruchom: node -v | grep -q '^v24\.' || { npm install -g n && n 24 && hash -r; }; corepack enable && pnpm install --frozen-lockfile && pnpm db:migrate && pnpm db:seed. Konfiguracja pochodzi ze zmiennych środowiska; nie twórz ani nie commituj pliku .env.

USTALENIE FAZY (faza N = kamień milowy MN z docs/ROADMAP.md, gałąź phase-N)
1. git fetch origin --prune. Znajdź gałąź origin/phase-N z najwyższym N.
2. Przeczytaj docs/HANDOFF.md z tej gałęzi.
3. Jeśli status to phase-complete albo jedyne pozostałe punkty wymagają zasobów autora:
   - nowa faza to N+1; jeśli N+1 > 5, zakończ bez zmian;
   - jeśli origin/phase-(N+1) istnieje, użyj jej;
   - inaczej utwórz phase-(N+1) z origin/main, jeśli origin/phase-N jest już w main (git merge-base --is-ancestor origin/phase-N origin/main), w przeciwnym razie z origin/phase-N; od razu ją wypchnij.
4. W przeciwnym razie: git checkout phase-N i kontynuuj fazę N.

PRACA
5. Przeczytaj CLAUDE.md, docs/HANDOFF.md, docs/ARCHITECTURE.md, kamień MN w docs/ROADMAP.md (N z nazwy gałęzi phase-N) i dokumenty, których dotyczy (docs/SPEC.md, docs/DATA_MODEL.md).
5a. git log -5, pnpm check && pnpm lint && pnpm test. Jeśli ostatni commit zaczyna się od "WIP:" albo testy nie przechodzą: najpierw porównaj HANDOFF z kodem, napraw, uzupełnij HANDOFF, commit.
5b. Jeśli w HANDOFF.md nie ma sekcji "Zatwierdzony plan" dla tej fazy: zapisz propozycję w sekcji "Proponowany plan", ustaw status: blocked z blokerem "plan czeka na akceptację autora", commit, push na gałąź fazy i zakończ. Nie pisz kodu.
6. Zapisz w HANDOFF.md ("Następny krok"), od którego punktu zatwierdzonego planu zaczynasz, commit i działaj według planu. Po każdym punkcie: check, lint, test, odhaczenie w ROADMAP, aktualizacja HANDOFF, commit (Conventional Commits).
7. Zasady: tryb testowy (bez Dockera, Tailscale, prawdziwej bazy data/ i .env autora); testy i lint przed każdym commitem; małe commity i push na gałąź fazy; nigdy push na main, merge ani PR do main; nie zmieniaj autopilot.yml, CLAUDE.md, docs/SPEC.md, docs/DATA_MODEL.md, .claude/, plików .env*, katalogu data/ ani zastosowanych migracji w drizzle/; rozjazd kodu z dokumentacją i kroki wymagające zasobów autora do "Blokery"; nie zaczynaj kolejnej fazy.

KONIEC
8. Zaktualizuj docs/HANDOFF.md (status, phase, branch, data, co zrobione, następny krok, blokery, lista do ręcznego sprawdzenia), commit i push na gałąź fazy.
```

## Na co dzień
- **Wychodzę:** HANDOFF + push gałęzi fazy -> na `main` w `autopilot.yml`: `enabled: true`, `branch: <gałąź>` (przez PR, jeśli działa `protect-main`) -> **Resume** (opcjonalnie **Run now**).
- **Postęp z telefonu:** aplikacja Claude -> Code, albo `docs/HANDOFF.md` na github.com (na gałęzi fazy).
- **Wracam:** `enabled: false` + **Pause** -> `git checkout <gałąź> && git pull` -> czytam "Blokery" -> testy ręczne -> sam mergeuję do `main`.
- **Nowa faza:** po merge poprzedniej akceptuję plan (lokalnie `/milestone`), plan trafia do sekcji "Zatwierdzony plan" w HANDOFF na gałęzi `phase-N`, dopiero wtedy autopilot może ją realizować.
- Zasada przeciw konfliktom: push przed wyjściem, pull po powrocie, nigdy lokalnie na tej samej gałęzi w trakcie sesji w chmurze.
