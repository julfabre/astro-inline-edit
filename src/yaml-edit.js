// @ts-check
// Rewrites one text field of a YAML document, keeping comments and the rest of the file intact.
import { parseDocument, isScalar, Scalar } from 'yaml';

/** Must stay identical between normalization and edits, otherwise every edit reformats the file. */
export const YAML_OPTIONS = Object.freeze({ lineWidth: 100, minContentWidth: 0 });

const KEY_PATTERN = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;

export class FieldError extends Error {}

/** @param {string} key dotted path, e.g. "hero.cards.0.title" */
export function parseKey(key) {
	if (!KEY_PATTERN.test(key)) throw new FieldError(`Invalid key "${key}".`);
	return key.split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

/**
 * @param {string} source YAML file content
 * @param {string} key dotted path of a text field
 * @param {string} value new text
 * @param {object} [options] yaml stringify options
 * @returns {string} new YAML file content
 */
export function setTextField(source, key, value, options = YAML_OPTIONS) {
	const document = parseDocument(source);
	if (document.errors.length > 0) {
		throw new FieldError(`Invalid YAML: ${document.errors[0].message}`);
	}
	const node = document.getIn(parseKey(key), true);
	if (!isScalar(node) || typeof node.value !== 'string') {
		throw new FieldError(`"${key}" is not an editable text field.`);
	}

	node.value = value;
	if (value.includes('\n')) {
		// Line breaks are meaningful: literal block « |- ».
		node.type = Scalar.BLOCK_LITERAL;
	} else if (node.type === Scalar.BLOCK_LITERAL || node.type === Scalar.BLOCK_FOLDED) {
		// A paragraph stays a folded block « >- ».
		node.type = Scalar.BLOCK_FOLDED;
	} else {
		// A short text goes back to the simplest style (unquoted when possible).
		node.type = undefined;
	}
	return document.toString(options);
}

/**
 * Rewrites a YAML file in the exact format used by setTextField, so later edits only touch one line.
 * @param {string} source
 * @param {object} [options]
 */
export function normalizeYaml(source, options = YAML_OPTIONS) {
	return parseDocument(source).toString(options);
}
