/**
 * `onchange` handler for filter controls: submits the control's form right away. Without
 * JavaScript the form still has its submit button. Pair the form with
 * `data-sveltekit-keepfocus` and `data-sveltekit-noscroll` so the page does not jump.
 */
export function submitOnChange(event: Event): void {
	const control = event.currentTarget;
	if (control instanceof HTMLSelectElement || control instanceof HTMLInputElement) {
		control.form?.requestSubmit();
	}
}
