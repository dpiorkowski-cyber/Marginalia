# Testy zaliczone

Testy przeniesione z `TESTS-TODO.md` po oznaczeniu `[x]`, z datą przeniesienia.

## Faza 4 (M4)

- [x] Testy end-to-end `pnpm test:e2e` na tym komputerze: 7 zaliczonych, 1 pominięty (szuflada menu na desktopie). Uruchomił Claude, 2026-12-07.
- [x] Migracja 0003 na lokalnej bazie `data/marginalia.db`: tabele `works_fts` i `journal_fts`, zaindeksowane 3 dzieła i 2 wpisy. Uruchomił Claude na prośbę autora, 2026-12-07.

- [x] Testy end-to-end po zmianie wyszukiwarki i menu (zakładki "Moje dzieła" / "Wszystkie dzieła", przekierowanie z `/c/books`): 7 zaliczonych, 1 pominięty. Uruchomił Claude, 2026-12-07.

### Zaliczone przez autora 2026-12-07

- [x] Dodawanie dzieła: początek istniejącego tytułu wpisany bez polskich znaków (np. "zolw", "lodz") pokazuje podpowiedź.
- [x] Dodawanie dzieła: ten sam tytuł w tej samej kategorii (inna wielkość liter, bez polskich znaków) pokazuje ostrzeżenie o duplikacie.
- [x] Widok kategorii: liczniki przy kategoriach w menu zgadzają się z liczbą moich podejść.
- [x] Widok kategorii: przełączniki "Moje / Cały katalog" i "Kafelki / Tabela", filtry i sortowanie działają; po odświeżeniu strony filtry zostają (są w adresie).
- [x] Wyszukiwarka: tytuł wpisany bez polskich znaków i sam początek słowa znajdują dzieło.
- [x] Wyszukiwarka: słowo z mojej notatki znajduje dzieło i pokazuje fragment notatki z podświetlonym słowem.
- [x] Wyszukiwarka: "Cały katalog" pokazuje też dzieła spoza mojego dziennika (z napisem "Nie w moim dzienniku").
- [x] Oś czasu: widać moje rozpoczęcia, ukończenia/porzucenia i wpisy pogrupowane po miesiącach; tytuł prowadzi do podejścia.
