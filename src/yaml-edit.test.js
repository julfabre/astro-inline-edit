import { describe, expect, test } from 'vitest';
import { setTextField, normalizeYaml, parseKey, FieldError } from './yaml-edit.js';

const SOURCE = normalizeYaml(`# Home page texts

hero:
  title: |-
    Fresh bread,
    [every single morning.]{.brand}
  text: >-
    Our bakery opens at seven. Every loaf is kneaded by hand and baked on stone, with flour from
    the mill down the road.
  button: See the menu
  proofs:
    - Organic flour
    - Open on Sundays
  number: "01"
scores:
  - label: Crust
    value: 8.8
`);

describe('setTextField', () => {
	test('changes only the edited line and keeps comments', () => {
		const result = setTextField(SOURCE, 'hero.button', 'See an example');
		const before = SOURCE.split('\n');
		const after = result.split('\n');
		expect(after[0]).toBe('# Home page texts');
		expect(after.filter((line, i) => line !== before[i])).toEqual(['  button: See an example']);
	});

	test('edits list items and nested list fields', () => {
		expect(setTextField(SOURCE, 'hero.proofs.1', 'Open every day')).toContain('    - Open every day');
		expect(setTextField(SOURCE, 'scores.0.label', 'Crumb')).toContain('  - label: Crumb');
	});

	test('a round trip gives back the exact same file', () => {
		const changed = setTextField(SOURCE, 'hero.button', 'Odd: [text] # with symbols');
		expect(setTextField(changed, 'hero.button', 'See the menu')).toBe(SOURCE);
	});

	test('a paragraph stays a folded block', () => {
		const result = setTextField(SOURCE, 'hero.text', 'A shorter paragraph.');
		expect(result).toContain('  text: >-\n    A shorter paragraph.');
	});

	test('line breaks produce a literal block', () => {
		const result = setTextField(SOURCE, 'hero.button', 'Line one\nLine two');
		expect(result).toContain('  button: |-\n    Line one\n    Line two');
	});

	test('a numeric-looking text stays a string', () => {
		const result = setTextField(SOURCE, 'hero.number', '02');
		expect(result).toContain('number: "02"');
	});

	test('refuses a field that is not a text', () => {
		expect(() => setTextField(SOURCE, 'hero.proofs', 'x')).toThrow(FieldError);
		expect(() => setTextField(SOURCE, 'scores.0.value', 'x')).toThrow(FieldError);
		expect(() => setTextField(SOURCE, 'hero.missing', 'x')).toThrow(FieldError);
	});

	test('refuses invalid YAML', () => {
		expect(() => setTextField('a: [unclosed', 'a', 'x')).toThrow(FieldError);
	});
});

describe('parseKey', () => {
	test('converts numeric parts to indexes', () => {
		expect(parseKey('cards.2.title')).toEqual(['cards', 2, 'title']);
	});

	test('refuses unsafe keys', () => {
		expect(() => parseKey('../etc')).toThrow(FieldError);
		expect(() => parseKey('a..b')).toThrow(FieldError);
	});
});

describe('normalizeYaml', () => {
	test('is idempotent', () => {
		expect(normalizeYaml(SOURCE)).toBe(SOURCE);
	});
});
