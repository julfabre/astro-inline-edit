import { describe, expect, test } from 'vitest';
import { formatText, escapeAttribute } from './format.js';

const NBSP = ' ';

describe('formatText', () => {
	test('escapes HTML', () => {
		expect(formatText('<script>alert(1)</script> & co')).toBe('&lt;script&gt;alert(1)&lt;/script&gt; &amp; co');
	});

	test('turns [words]{.class} into a span', () => {
		expect(formatText('Fresh bread, [every single morning.]{.brand}')).toBe(
			'Fresh bread, <span class="brand">every single morning.</span>',
		);
	});

	test('turns [words](/link) into a link', () => {
		expect(formatText('See [the menu](/menu).')).toBe('See <a href="/menu">the menu</a>.');
	});

	test('refuses unsafe link targets', () => {
		expect(formatText('[click](javascript:alert(1))')).not.toContain('<a');
	});

	test('turns line breaks into <br>', () => {
		expect(formatText('Line one\nLine two')).toBe('Line one<br>Line two');
	});

	test('leaves spacing untouched by default', () => {
		expect(formatText('Prix : 49 €')).toBe('Prix : 49 €');
	});

	test('adds non-breaking spaces with frenchSpacing', () => {
		expect(formatText('« Prix : 49 € ! »', { frenchSpacing: true })).toBe(
			`«${NBSP}Prix${NBSP}: 49${NBSP}€${NBSP}!${NBSP}»`,
		);
	});
});

describe('escapeAttribute', () => {
	test('escapes double quotes', () => {
		expect(escapeAttribute('a "b" <c>')).toBe('a &quot;b&quot; &lt;c&gt;');
	});
});
