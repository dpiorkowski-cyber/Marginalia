# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 4 (M4) - przed merge `phase-4` do `main`

### Dodawanie dzieła

- [ ] Początek istniejącego tytułu wpisany bez polskich znaków (np. "zolw", "lodz") pokazuje podpowiedź.
- [ ] Ten sam tytuł w tej samej kategorii (inna wielkość liter, bez polskich znaków) pokazuje ostrzeżenie o duplikacie.

### Widok kategorii

- [ ] Liczniki przy kategoriach w menu zgadzają się z liczbą moich podejść.
- [ ] Przełączniki "Moje / Cały katalog" i "Kafelki / Tabela", filtry i sortowanie działają; po odświeżeniu strony filtry zostają (są w adresie).

### Wyszukiwarka (`/search`)

- [ ] Tytuł wpisany bez polskich znaków i sam początek słowa znajdują dzieło.
- [ ] Słowo z mojej notatki znajduje dzieło i pokazuje fragment notatki z podświetlonym słowem.
- [ ] Filtry razem: kategoria + tag + status (np. Filmy, horror, ukończone).
- [ ] Zakres dat: podejście pasuje, gdy rozpoczęcie, zakończenie albo mój wpis wypada w zakresie.
- [ ] "Cały katalog" pokazuje też dzieła spoza mojego dziennika (z napisem "Nie w moim dzienniku").
- [ ] Znaki specjalne w polu (`"`, `*`, `NEAR(`, `-`, `)`) nie powodują błędu.

### Oś czasu (`/timeline`)

- [ ] Widać moje rozpoczęcia, ukończenia/porzucenia i wpisy pogrupowane po miesiącach; tytuł prowadzi do podejścia.
- [ ] Przy aktywności w więcej niż 3 miesiącach pojawia się "Starsze" i ładuje wcześniejsze miesiące.

### Domownicy (dwa konta, A i B)

- [ ] Podejście A z widocznością "Domownicy" i wpis "Domownicy": B widzi je na karcie dzieła w sekcji "Domownicy".
- [ ] Prywatne podejście i prywatne wpisy A są niewidoczne dla B (karta dzieła, wyszukiwarka, oś czasu).
- [ ] Wpis "Domownicy" w prywatnym podejściu A jest niewidoczny dla B.

### Bez JavaScriptu (wyłączony JS w przeglądarce)

- [ ] Formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.

### Telefon (390 px; prawdziwy telefon przez LAN/Tailscale albo tryb urządzenia w DevTools)

- [ ] Menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).

## Zaległe z fazy 3

- [ ] Autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
