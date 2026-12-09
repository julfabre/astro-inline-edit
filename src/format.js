// @ts-check
// Text formatting shared by the page rendering and the inline editor (instant preview).
//   [words]{.class}   -> <span class="class">words</span>
//   [words](/link)    -> <a href="/link">words</a>
//   line break        -> <br>
// Optional French spacing: a space before : ; ? ! € » and after « becomes non-breaking.

const NBSP = ' ';
const SAFE_URL = /^(\/|#|https?:\/\/|mailto:|tel:)/;

/** @param {string} text */
export function escapeHtml(text) {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** @param {string} text */
export function escapeAttribute(text) {
	return escapeHtml(text).replace(/"/g, '&quot;');
}

/**
 * @param {string} source text as written in the YAML file
 * @param {{ frenchSpacing?: boolean }} [options]
 * @returns {string} HTML
 */
export function formatText(source, { frenchSpacing = false } = {}) {
	let html = escapeHtml(source);
	if (frenchSpacing) {
		html = html.replace(/ ([:;?!€»])/g, `${NBSP}$1`).replace(/« /g, `«${NBSP}`);
	}
	return html
		.replace(/\[([^\]]+)\]\{\.([a-z][a-z0-9-]*)\}/g, '<span class="$2">$1</span>')
		.replace(/\[([^\]]+)\]\(([^)\s"]+)\)/g, (match, label, url) =>
			SAFE_URL.test(url) ? `<a href="${url}">${label}</a>` : match,
		)
		.replace(/\n/g, '<br>');
}
