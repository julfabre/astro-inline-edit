export interface Texts {
	/** Formatted HTML, to insert with `set:html`. Editable on the page in dev mode. */
	t(key: string): string;
	/** Plain text, for an attribute or the `<title>` tag. */
	raw(key: string): string;
	/** A list (cards, links, bullet points…). */
	list<T = Record<string, unknown>>(key: string): T[];
	/** Any value (number, boolean…). */
	value<T = unknown>(key: string): T;
}

/** Loads a texts file, e.g. `getTexts('home')` for `src/content/texts/home.yaml`. */
export function getTexts(file: string): Promise<Texts>;
