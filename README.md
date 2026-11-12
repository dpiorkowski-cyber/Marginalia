# Marginalia

Domowy pamiętnik kultury: gry, filmy, filmiki, książki, wiersze i inne.
Wspólny katalog dzieł, prywatne oceny i notatki każdego domownika, raporty miesięczne i roczne, wyszukiwanie.

Samodzielnie hostowana (Docker), dostępna w sieci lokalnej i przez Tailscale.

> Status: w budowie. Plan prac: [docs/ROADMAP.md](docs/ROADMAP.md).

## Dokumentacja
- [Specyfikacja](docs/SPEC.md)
- [Model danych](docs/DATA_MODEL.md)
- [Architektura](docs/ARCHITECTURE.md)
- [Roadmapa](docs/ROADMAP.md)
- [Decyzje](docs/DECISIONS.md)

## Szybki start (deweloperski)
```bash
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run user:create   # pierwsze konto = admin
npm run dev
```

## Uruchomienie produkcyjne
Instrukcja (Docker, Tailscale, backup, przeprowadzka) zostanie uzupełniona w kamieniu milowym M6.
