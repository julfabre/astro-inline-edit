// Astro dev toolbar app: click a text to edit it in place (dev only).
// Each text is wrapped in <inline-text data-file data-key data-source> by getTexts().
//   Enter: save   ·   Shift+Enter: line break   ·   Escape: cancel

import { defineToolbarApp } from 'astro/toolbar';
import config from 'virtual:astro-inline-edit/config';

const SESSION_KEY = 'astro-inline-edit:active';
const ACTIVE_CLASS = 'astro-inline-edit-active';
const TAG = 'inline-text';

const STYLE = `
	html.${ACTIVE_CLASS} ${TAG} {
		cursor: text;
		outline: 1px dashed rgba(99, 91, 255, 0.55);
		outline-offset: 2px;
		border-radius: 2px;
	}
	html.${ACTIVE_CLASS} ${TAG}:hover { outline: 2px solid rgba(99, 91, 255, 0.9); }
	html.${ACTIVE_CLASS} ${TAG}[contenteditable='plaintext-only'] {
		outline: 2px solid #00b8d9;
		background: rgba(0, 184, 217, 0.08);
		white-space: pre-wrap;
	}
	${TAG}.astro-inline-edit-error { outline: 2px solid #ff6b9d !important; }
`;

async function save(file, key, value) {
	const response = await fetch(config.route, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ file, key, value }),
	});
	const body = await response.json().catch(() => ({}));
	if (!response.ok) throw new Error(body.error ?? `Error ${response.status}`);
	return body.html;
}

// Updates every place showing this text, without reloading the page.
function apply(file, key, value, html) {
	document.querySelectorAll(TAG).forEach((element) => {
		if (element.dataset.file !== file || element.dataset.key !== key) return;
		element.innerHTML = html;
		element.dataset.source = value;
		element.classList.remove('astro-inline-edit-error');
	});
}

function edit(element) {
	const { file, key, source } = element.dataset;
	const initialHtml = element.innerHTML;
	let done = false;

	element.textContent = source;
	element.contentEditable = 'plaintext-only';
	element.focus();
	getSelection()?.selectAllChildren(element);

	const finish = async (shouldSave) => {
		if (done) return;
		done = true;
		element.removeEventListener('keydown', onKeyDown);
		element.removeEventListener('blur', onBlur);
		element.contentEditable = 'false';

		const value = element.innerText.replace(/\r/g, '').replace(/\n+$/, '');
		if (!shouldSave || value === source) {
			element.innerHTML = initialHtml;
			return;
		}
		try {
			apply(file, key, value, await save(file, key, value));
		} catch (error) {
			element.innerHTML = initialHtml;
			element.classList.add('astro-inline-edit-error');
			alert(`Text not saved (${file} → ${key}):\n${error.message}`);
		}
	};

	const onKeyDown = (event) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			finish(false);
		} else if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			finish(true);
		}
	};
	const onBlur = () => finish(true);

	element.addEventListener('keydown', onKeyDown);
	element.addEventListener('blur', onBlur);
}

export default defineToolbarApp({
	init(_canvas, app) {
		const style = document.createElement('style');
		style.textContent = STYLE;
		document.head.append(style);

		let active = false;
		const setActive = (state) => {
			active = state;
			document.documentElement.classList.toggle(ACTIVE_CLASS, state);
			sessionStorage.setItem(SESSION_KEY, state ? '1' : '0');
		};

		app.onToggled(({ state }) => setActive(state));

		// Edit mode stays on from page to page during the session.
		if (sessionStorage.getItem(SESSION_KEY) === '1') {
			setActive(true);
			app.toggleState({ state: true });
		}

		// In edit mode, clicking a text opens it instead of following the link or button.
		document.addEventListener(
			'click',
			(event) => {
				if (!active) return;
				const element = event.target instanceof Element ? event.target.closest(TAG) : null;
				if (!element) return;
				event.preventDefault();
				event.stopPropagation();
				if (element.isContentEditable) return;
				edit(element);
			},
			true,
		);
	},
});
