// @ts-check
// Reads a texts file from the content collection and renders its fields.
// In dev, every text is wrapped in <inline-text> so the toolbar app knows where it comes from.
import { getEntry } from 'astro:content';
import config from 'virtual:astro-inline-edit/config';
import { formatText, escapeAttribute } from './format.js';

/** @param {unknown} data @param {string} key */
function read(data, key) {
	return key
		.split('.')
		.reduce((/** @type {any} */ current, part) => (current == null ? undefined : current[part]), data);
}

/**
 * @param {string} file entry id in the collection, e.g. "home" for src/content/texts/home.yaml
 * @returns {Promise<import('./texts').Texts>}
 */
export async function getTexts(file) {
	const entry = await getEntry(/** @type {any} */ (config.collection), file);
	if (!entry) throw new Error(`Texts file not found: "${file}" in collection "${config.collection}".`);
	const data = entry.data;

	/** @param {string} key */
	function get(key) {
		const value = read(data, key);
		if (value === undefined) throw new Error(`Missing text in "${file}": "${key}".`);
		return value;
	}

	/** @param {string} key */
	function getString(key) {
		const value = get(key);
		if (typeof value !== 'string' && typeof value !== 'number') {
			throw new Error(`Field "${key}" in "${file}" must be a text.`);
		}
		return String(value);
	}

	return {
		t(key) {
			const source = getString(key);
			const html = formatText(source, { frenchSpacing: config.frenchSpacing });
			if (!config.editable) return html;
			return `<inline-text data-file="${escapeAttribute(file)}" data-key="${escapeAttribute(key)}" data-source="${escapeAttribute(source)}">${html}</inline-text>`;
		},
		raw(key) {
			return getString(key);
		},
		list(key) {
			const value = get(key);
			if (!Array.isArray(value)) throw new Error(`Field "${key}" in "${file}" must be a list.`);
			return value;
		},
		value(key) {
			return get(key);
		},
	};
}
