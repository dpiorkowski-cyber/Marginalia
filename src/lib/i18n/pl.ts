// All user-facing strings. Components import from here; no Polish text inline in markup.
// Entries are strings, or small functions for messages with parameters.

/** Polish plural form: 1 -> one, 2-4 (not 12-14) -> few, otherwise many. */
export function plural(n: number, one: string, few: string, many: string): string {
	if (n === 1) return one;
	const lastTwo = n % 100;
	const last = n % 10;
	return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

export const pl = {
	app: {
		name: 'Marginalia',
		tagline: 'Domowy pamiętnik kultury'
	},
	home: {
		title: 'Witaj w Marginaliach',
		intro:
			'Gry, filmy, filmiki, książki i wiersze w jednym miejscu: wspólny katalog i Twój prywatny dziennik.',
		greeting: (name: string) => `Cześć, ${name}!`,
		inProgressHeading: 'W trakcie',
		noInProgress: 'Nic nie jest teraz w trakcie. Otwórz dzieło i dodaj je do swojego dziennika.',
		quickEntry: 'Szybki wpis',
		quickEntryLabel: (title: string) => `Szybka notatka do: ${title}`,
		quickEntrySaved: 'Zapisano notatkę.',
		recentEntriesHeading: 'Ostatnie wpisy',
		noRecentEntries: 'Nie masz jeszcze wpisów.'
	},
	nav: {
		label: 'Menu główne',
		open: 'Otwórz menu',
		close: 'Zamknij menu',
		home: 'Strona główna',
		addWork: 'Dodaj dzieło',
		settings: 'Ustawienia',
		adminUsers: 'Użytkownicy',
		logout: 'Wyloguj',
		signedInAs: 'Zalogowano jako',
		categories: 'Kategorie',
		engagementCount: (n: number) =>
			`${n} ${plural(n, 'moje podejście', 'moje podejścia', 'moich podejść')}`
	},
	browse: {
		scopeLabel: 'Zakres',
		scopeMine: 'Moje',
		scopeAll: 'Cały katalog',
		emptyMine:
			'Nie masz jeszcze podejść w tej kategorii. Otwórz dzieło i dodaj je do swojego dziennika.',
		emptyAll: 'W tej kategorii nie ma jeszcze dzieł.',
		addWork: 'Dodaj dzieło',
		openWork: 'Karta dzieła',
		hiddenWork: 'dzieło ukryte',
		lastActivity: 'Ostatnia aktywność',
		notInJournal: 'Nie w moim dzienniku',
		filters: 'Filtry',
		filtersActive: 'Filtry (aktywne)',
		status: 'Status',
		tags: 'Tagi (wszystkie naraz, oddzielone przecinkami)',
		ratingFrom: 'Ocena od',
		ratingTo: 'Ocena do',
		year: 'Rok ukończenia',
		sort: 'Sortowanie',
		sorts: {
			activity: 'Ostatnia aktywność',
			rating: 'Ocena',
			title: 'Tytuł',
			finished: 'Data ukończenia'
		},
		apply: 'Pokaż',
		clear: 'Wyczyść filtry',
		viewLabel: 'Widok',
		views: { tiles: 'Kafelki', table: 'Tabela' },
		emptyFiltered: 'Nic nie pasuje do wybranych filtrów.',
		resultCount: (n: number) => `${n} ${plural(n, 'pozycja', 'pozycje', 'pozycji')}`,
		columns: {
			title: 'Tytuł',
			creator: 'Twórca',
			year: 'Rok',
			status: 'Status',
			rating: 'Ocena',
			started: 'Rozpoczęte',
			finished: 'Zakończone',
			myStatus: 'Mój status'
		}
	},
	validation: {
		username: 'Login: 3-32 znaki, małe litery, cyfry, kropka, myślnik lub podkreślenie.',
		displayNameRequired: 'Podaj nazwę wyświetlaną.',
		displayNameTooLong: 'Nazwa wyświetlana może mieć najwyżej 64 znaki.',
		passwordTooShort: 'Hasło musi mieć co najmniej 10 znaków.',
		passwordTooLong: 'Hasło może mieć najwyżej 256 znaków.',
		passwordsDiffer: 'Hasła nie są takie same.',
		passwordRequired: 'Podaj hasło.',
		categoryRequired: 'Wybierz kategorię.',
		titleRequired: 'Podaj tytuł.',
		titleTooLong: 'Tytuł może mieć najwyżej 300 znaków.',
		creatorTooLong: 'Pole twórcy może mieć najwyżej 200 znaków.',
		yearInvalid: 'Rok musi być liczbą całkowitą od -3000 do 2100.',
		descriptionTooLong: 'Opis może mieć najwyżej 2000 znaków.',
		dateInvalid: 'Podaj poprawną datę.',
		ratingInvalid: 'Ocena musi być liczbą całkowitą od 1 do 10.',
		statusInvalid: 'Wybierz status.',
		visibilityInvalid: 'Wybierz widoczność.',
		kindInvalid: 'Wybierz typ wpisu.',
		entryBodyRequired: 'Wpisz treść wpisu.',
		entryBodyTooLong: (max: number) =>
			`Wpis może mieć najwyżej ${max.toLocaleString('pl-PL')} znaków.`,
		finishedBeforeStarted: 'Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.',
		fieldTooLong: (label: string, max: number) => `${label}: najwyżej ${max} znaków.`,
		fieldNumber: (label: string) => `${label}: podaj liczbę nieujemną.`,
		fieldUrl: (label: string) =>
			`${label}: podaj pełny adres zaczynający się od http:// lub https://.`
	},
	works: {
		addTitle: 'Dodaj dzieło',
		editTitle: 'Edytuj dzieło',
		category: 'Kategoria',
		chooseCategory: 'Wybierz kategorię',
		title: 'Tytuł',
		originalTitle: 'Tytuł oryginalny',
		creator: 'Twórca',
		creatorHint: 'Autor, reżyser, studio lub kanał',
		year: 'Rok',
		description: 'Krótki opis',
		descriptionHint: 'Ogólny opis dzieła, bez spoilerów i osobistych wrażeń (maks. 2000 znaków).',
		save: 'Zapisz dzieło',
		cancel: 'Anuluj',
		noCategories: 'Brak kategorii w bazie. Administrator musi uruchomić: pnpm db:seed',
		alreadyInCatalog: 'Już w katalogu:',
		duplicateWarning:
			'W tej kategorii jest już dzieło o takim tytule. Otwórz istniejące albo potwierdź, że to inne dzieło.',
		confirmDuplicate: 'To inne dzieło, dodaj mimo to',
		unknownCategory: 'Wybrana kategoria nie istnieje.',
		categoryFields: 'Pola dla tej kategorii',
		refreshFields: 'Pokaż pola wybranej kategorii',
		addedBy: (name: string, date: string) => `Dodane przez ${name}, ${date}`,
		saved: 'Zmiany zapisane.',
		noChanges: 'Nic się nie zmieniło.',
		historyHeading: (count: number) => `Historia zmian (${count})`,
		historyEmpty: 'Brak zmian od dodania.',
		historyEntry: (name: string, date: string) => `${name}, ${date}`,
		emptyValue: '(puste)',
		fieldLabels: {
			categoryId: 'Kategoria',
			title: 'Tytuł',
			originalTitle: 'Tytuł oryginalny',
			creator: 'Twórca',
			year: 'Rok',
			description: 'Opis'
		},
		engagementsHeading: 'Moje podejścia',
		noEngagements: 'Nie masz jeszcze podejść do tego dzieła.',
		householdHeading: 'Domownicy',
		noHousehold: 'Nikt z domowników nie udostępnił swojego podejścia do tego dzieła.',
		edit: 'Edytuj',
		hide: 'Ukryj',
		restore: 'Przywróć',
		hiddenBanner: (date: string) =>
			`To dzieło zostało ukryte ${date}. Widzą je tylko administratorzy.`
	},
	login: {
		title: 'Logowanie',
		username: 'Login',
		password: 'Hasło',
		submit: 'Zaloguj się',
		invalid: 'Nieprawidłowy login lub hasło.',
		tooManyAttempts: (minutes: number) =>
			`Zbyt wiele nieudanych prób. Spróbuj ponownie za ${minutes} min.`
	},
	settings: {
		title: 'Ustawienia',
		mustChangePassword: 'Twoje hasło zostało zresetowane. Ustaw nowe hasło, aby kontynuować.',
		profileHeading: 'Profil',
		displayName: 'Nazwa wyświetlana',
		saveProfile: 'Zapisz nazwę',
		profileSaved: 'Nazwa zapisana.',
		passwordHeading: 'Zmiana hasła',
		currentPassword: 'Obecne hasło',
		newPassword: 'Nowe hasło',
		confirmPassword: 'Powtórz nowe hasło',
		savePassword: 'Zmień hasło',
		passwordSaved: 'Hasło zmienione. Pozostałe sesje zostały wylogowane.',
		currentPasswordInvalid: 'Obecne hasło jest nieprawidłowe.',
		passwordUnchanged: 'Nowe hasło musi się różnić od obecnego.'
	},
	adminUsers: {
		title: 'Użytkownicy',
		listHeading: 'Konta',
		colUsername: 'Login',
		colDisplayName: 'Nazwa',
		colRole: 'Rola',
		colStatus: 'Status',
		colActions: 'Akcje',
		roleAdmin: 'administrator',
		roleUser: 'użytkownik',
		statusActive: 'aktywne',
		statusDisabled: 'zablokowane',
		statusMustChange: 'czeka na zmianę hasła',
		you: '(Ty)',
		addHeading: 'Dodaj konto',
		username: 'Login',
		displayName: 'Nazwa wyświetlana',
		add: 'Dodaj konto',
		disable: 'Zablokuj',
		enable: 'Odblokuj',
		resetPassword: 'Resetuj hasło',
		usernameTaken: 'Ten login jest już zajęty.',
		cannotDisableSelf: 'Nie możesz zablokować własnego konta.',
		cannotResetSelf: 'Własne hasło zmienisz w ustawieniach.',
		userNotFound: 'Nie znaleziono użytkownika.',
		disabled: (name: string) => `Konto ${name} zostało zablokowane, a jego sesje wylogowane.`,
		enabled: (name: string) => `Konto ${name} zostało odblokowane.`,
		tempPasswordIntro: (name: string) =>
			`Hasło tymczasowe dla ${name}. Przekaż je tej osobie; nie zostanie pokazane ponownie:`,
		tempPasswordHint: 'Przy pierwszym logowaniu trzeba będzie ustawić własne hasło.'
	},
	tags: {
		heading: 'Tagi',
		none: 'Brak tagów.',
		label: 'Tagi',
		hint: 'Oddziel przecinkami, np. horror, klimatyczne',
		addLabel: 'Dodaj tagi',
		add: 'Dodaj',
		remove: (name: string) => `Usuń tag ${name}`,
		empty: 'Podaj nazwę tagu.',
		comma: 'Nazwa tagu nie może zawierać przecinka.',
		tooLong: (max: number) => `Tag może mieć najwyżej ${max} znaków.`,
		tooMany: (max: number) => `Naraz można dodać najwyżej ${max} tagów.`
	},
	seed: {
		categories: {
			games: 'Gry',
			films: 'Filmy',
			videos: 'Filmiki',
			books: 'Książki',
			poems: 'Wiersze',
			other: 'Inne'
		},
		fields: {
			platform: 'Platforma',
			hoursPlayed: 'Godziny gry',
			director: 'Reżyser',
			runtimeMin: 'Czas trwania (min)',
			url: 'Adres URL',
			channel: 'Kanał',
			pages: 'Liczba stron',
			publisher: 'Wydawca',
			collection: 'Tomik / zbiór'
		},
		genreTags: [
			'akcja',
			'przygodowa',
			'rpg',
			'strategia',
			'horror',
			'thriller',
			'kryminał',
			'fantasy',
			'sci-fi',
			'dramat',
			'komedia',
			'romans',
			'dokument',
			'historyczny',
			'reportaż',
			'poezja',
			'animacja',
			'indie'
		]
	},
	journal: {
		statuses: {
			planned: 'Planowane',
			in_progress: 'W trakcie',
			completed: 'Ukończone',
			dropped: 'Porzucone'
		},
		visibilities: {
			private: 'Tylko ja',
			household: 'Domownicy'
		},
		statusLabel: 'Status',
		addToJournal: 'Dodaj do mojego dziennika',
		startedOn: 'Rozpoczęte',
		finishedOn: 'Zakończone',
		rating: 'Ocena',
		visibility: 'Widoczność',
		ratingValue: (rating: string) => `${rating}/10`,
		noDate: 'brak daty',
		engagementTitle: (title: string) => `Podejście: ${title}`,
		openEngagement: 'Otwórz',
		backToWork: 'Wróć do karty dzieła',
		editEngagement: 'Edytuj podejście',
		save: 'Zapisz',
		saved: 'Zapisano.',
		noRating: 'bez oceny',
		finishedOnHint: 'Puste przy statusie ukończone lub porzucone: wpiszemy dzisiejszą datę.',
		personalTags: 'Tagi osobiste',
		personalTagsHint: 'Widzisz je tylko Ty. Oddziel przecinkami, np. do powtórki, z rodziną',
		deleteEngagement: 'Usuń podejście',
		deleteConfirm: 'Rozumiem, że usunę to podejście razem ze wszystkimi wpisami.',
		deleteConfirmRequired: 'Zaznacz potwierdzenie, aby usunąć podejście.',
		kinds: {
			liked: 'Podobało mi się',
			disliked: 'Nie podobało mi się',
			thought: 'Przemyślenie',
			quote: 'Cytat',
			note: 'Notatka'
		},
		entriesHeading: 'Dziennik',
		noEntries: 'Brak wpisów. Dodaj pierwszy poniżej.',
		addEntry: 'Nowy wpis',
		entryDate: 'Data',
		entryKind: 'Typ',
		entryBody: 'Treść',
		entryBodyHint: 'Markdown: **pogrubienie**, _kursywa_, > cytat, - lista, [link](https://…).',
		momentRating: 'Ocena chwilowa',
		saveEntry: 'Zapisz wpis',
		preview: 'Podgląd',
		previewHeading: 'Podgląd wpisu',
		previewEmpty: 'Nic do pokazania.',
		editEntry: 'Edytuj wpis',
		editEntryTitle: (title: string) => `Edycja wpisu: ${title}`,
		deleteEntry: 'Usuń wpis',
		cancel: 'Anuluj',
		privateEngagementNote:
			'To podejście jest prywatne, więc jego wpisy widzisz tylko Ty, nawet z widocznością "Domownicy".',
		effectivelyPrivate: 'widoczny tylko dla Ciebie (podejście prywatne)',
		edited: 'edytowano',
		workHidden: 'To dzieło zostało ukryte w katalogu; Twoje podejście i wpisy pozostają.'
	},
	errors: {
		forbidden: 'Brak dostępu.',
		notFound: 'Nie znaleziono strony.',
		generic: 'Coś poszło nie tak.',
		backHome: 'Wróć na stronę główną'
	},
	cli: {
		createUser: {
			title: 'Tworzenie konta Marginalia',
			firstUserIsAdmin: 'To pierwsze konto, więc otrzyma rolę administratora.',
			username: 'Login: ',
			displayName: 'Nazwa wyświetlana: ',
			password: 'Hasło: ',
			confirmPassword: 'Powtórz hasło: ',
			usernameTaken: 'Ten login jest już zajęty.',
			created: (username: string, role: string) => `Utworzono konto ${username} (rola: ${role}).`,
			noMigrations: 'Brak migracji. Uruchom najpierw: pnpm db:migrate',
			noTty: 'To polecenie wymaga interaktywnego terminala.'
		}
	}
} as const;
