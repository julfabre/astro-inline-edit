import type { AstroIntegration } from 'astro';

export interface InlineEditOptions {
	/** Content collection holding the texts. Default: "texts". */
	collection?: string;
	/** Folder of the YAML files, relative to the project root. Default: "src/content/texts". */
	directory?: string;
	/** Local route used to save edits. Default: "/__inline-edit". */
	route?: string;
	/** Non-breaking spaces before : ; ? ! € » and after « (French typography). Default: false. */
	frenchSpacing?: boolean;
	/** After an edit, Astro's full page reload is ignored for this long (ms). Default: 2000. */
	silentReloadMs?: number;
}

export default function inlineEdit(options?: InlineEditOptions): AstroIntegration;
