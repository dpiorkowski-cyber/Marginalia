// Day-date helpers shared by server and UI.

/** "Today" is always counted in the household's time zone (author decision, see DECISIONS.md). */
export const APP_TIME_ZONE = 'Europe/Warsaw';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
	timeZone: APP_TIME_ZONE,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

/** Today's date as `YYYY-MM-DD` in `APP_TIME_ZONE`. */
export function todayIso(now: Date = new Date()): string {
	return dayFormatter.format(now);
}

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
	timeZone: APP_TIME_ZONE,
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

/** A moment's time of day as `09:05` in `APP_TIME_ZONE`. */
export function formatTime(moment: Date): string {
	return timeFormatter.format(moment);
}

/** A moment as `13.11.2026, 09:05` in `APP_TIME_ZONE`. */
export function formatDateTime(moment: Date): string {
	return `${formatDay(todayIso(moment))}, ${formatTime(moment)}`;
}

/** Formats a `YYYY-MM-DD` day date for display, e.g. `13.11.2026`. */
export function formatDay(day: string): string {
	const [year, month, date] = day.split('-');
	return `${date}.${month}.${year}`;
}
