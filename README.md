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
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm user:create   # pierwsze konto = admin
pnpm dev
```

## Uruchomienie produkcyjne
Instrukcja (Docker, Tailscale, backup, przeprowadzka) zostanie uzupełniona w kamieniu milowym M6.

### Obraz na różne architektury (amd64, arm64)
Najprościej zbudować obraz na tej maszynie, na której ma działać: `docker compose up -d --build` buduje go dla
architektury hosta (PC z Windows lub Linuksem to amd64, Mac z Apple Silicon i Raspberry Pi to arm64).
Moduł natywny `better-sqlite3` kompiluje się wtedy w kontenerze docelowej architektury.

Obraz dla innej maszyny (np. budowany na PC, uruchamiany na Raspberry Pi) albo dla obu naraz robi `buildx`:

```bash
# jednorazowo: builder z obsługą wielu platform (Docker Desktop ma go wbudowanego)
docker buildx create --name marginalia --use

# obraz dla jednej obcej architektury, załadowany do lokalnego Dockera
docker buildx build --platform linux/arm64 -t marginalia:latest --load .
docker save marginalia:latest | ssh pi@raspberrypi docker load

# obie architektury naraz (wynik trzeba wypchnąć do rejestru albo zapisać jako plik)
docker buildx build --platform linux/amd64,linux/arm64 -t <rejestr>/marginalia:latest --push .
```

Budowanie obcej architektury działa przez emulację (QEMU), więc trwa kilka razy dłużej niż natywne.
Obraz działa jako użytkownik `node` (nie root) i ma healthcheck na `/healthz` (`docker compose ps` pokazuje
`healthy`).
