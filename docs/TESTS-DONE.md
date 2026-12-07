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

### Zaliczone przez autora 2026-12-07 (druga runda)

- [x] W menu po lewej zamiast listy kategorii są "Moje dzieła" i pod nimi "Wszystkie dzieła".
- [x] "Moje dzieła": u góry zakładki "Wszystkie", Gry, Filmy, Filmiki, Książki, Wiersze, Inne z liczbą moich podejść; zakładka "Wszystkie" otwiera się domyślnie.
- [x] "Wszystkie dzieła": te same zakładki z liczbą dzieł w katalogu, widać też dzieła dodane przez innych.
- [x] Wyszukiwarka: status wybierany z listy rozwijanej, w obu zakresach (w "Cały katalog" filtruje po moim statusie).
- [x] Wyszukiwarka: wyniki od najnowszych ("Tylko moje": ostatnia aktywność, "Cały katalog": data dodania dzieła).
- [x] Wyszukiwarka: znaki specjalne w polu (`"`, `*`, `NEAR(`, `-`, `)`) nie powodują błędu.
- [x] Oś czasu: przy aktywności w więcej niż 3 miesiącach pojawia się "Starsze" i ładuje wcześniejsze miesiące.
- [x] Prywatne podejście: formularz "Dodaj wpis" nie ma pola "Widoczność", tylko informację, że wpisy widzisz tylko Ty.
- [x] Prywatne podejście: informacja i przycisk "Udostępnij podejście domownikom"; po kliknięciu potwierdzenie, a w formularzu wpisu wraca pole "Widoczność".
- [x] Prywatne podejście: edycja wpisu nie pokazuje pola "Widoczność" i nie zmienia zapisanej widoczności.
- [x] Po udostępnieniu wpisy dodane wcześniej (jako "Tylko ja") nadal są niewidoczne dla innego konta.
- [x] Domownicy: konto A udostępnia podejście i dodaje wpis "Domownicy": B widzi podejście i wpis na karcie dzieła.
- [x] Domownicy: prywatne podejście i prywatne wpisy A są niewidoczne dla B (karta dzieła, wyszukiwarka, oś czasu).
- [x] Domownicy: "test" widzi na karcie "Enshrouded" podejście FurrPuff i wpis "dobre" (oba "Domownicy").

### Zaliczone przez autora 2026-12-07 (trzecia runda)

- [x] "Moje dzieła": filtry (status, tagi, ocena, rok ukończenia), sortowanie i "Kafelki / Tabela" działają; przy zmianie zakładki filtry zostają.
- [x] "Wszystkie dzieła": filtr "Mój status" (w tym "Nie w moim dzienniku") i tagi działają; przy zmianie zakładki zostają.
- [x] "Wszystkie dzieła": domyślnie najnowsze dzieła na górze; sortowanie "Tytuł" (polskie litery) i "Rok wydania" (dzieła bez roku na końcu).
- [x] Wyszukiwarka: pola "Kategoria", "Tagi" i "Status" są w jednej linii.

### Zaliczone przez autora 2026-12-07 (czwarta runda)

- [x] "Moje dzieła": zaznaczenie statusu i zmiana sortowania od razu odświeżają listę; panel filtrów zostaje otwarty, strona nie skacze na górę.
- [x] "Wszystkie dzieła": "Mój status" i sortowanie działają od razu; po powrocie do "Dowolny" panel filtrów zostaje otwarty.
- [x] Wyszukiwarka: zmiana "Kategoria" lub "Status" od razu odświeża wyniki.
- [x] Pola tekstowe (tagi, ocena, rok, daty) nadal zatwierdza się przyciskiem albo Enterem.

## Faza 5 (M5)

### Zaliczone przez autora 2026-12-08

- [x] "Raporty" w menu otwiera bieżący miesiąc; "Poprzedni miesiąc" przechodzi wstecz, a "Następny miesiąc" nie pokazuje się dla przyszłych miesięcy.
- [x] Ukończone pogrupowane po kategoriach z datą i oceną; ukończone ostatniego dnia miesiąca jest w tym miesiącu, a pierwszego dnia następnego już nie.
- [x] Liczby (rozpoczęte, porzucone, wpisy, aktywne podejścia) i średnia ocena zgadzają się z danymi; średnia pomija ukończone bez oceny.
- [x] "Najwyżej oceniona" i "Najdłuższy wpis" pokazują właściwe pozycje; tytuł prowadzi do podejścia.
- [x] Podejścia i wpisy innego konta (także udostępnione domownikom) nie liczą się w moim raporcie.
- [x] "Cały rok" otwiera rok; linki do miesięcy działają (przyszłe miesiące wyszarzone).
- [x] Tabela "Według kategorii" i "Razem" zgadzają się z danymi; "Najlepsze w kategoriach" to do 5 ocenionych, od najwyższej oceny.
- [x] Wykresy "Ukończone", "Wpisy" i rozkład ocen; wartość po najechaniu; "Dane wykresu" z tymi samymi liczbami.
- [x] "Najczęstsze tagi" i "Moje tagi osobiste" z liczbami; bez tagów osobistych innego konta.
- [x] "Pobierz jako Markdown" pobiera raport roku i miesiąca z tymi samymi danymi co strona (wcześniejsza rozbieżność: otwarty był starszy plik).
