// @ts-check
// Astro integration: edit your site's texts directly on the page, in dev mode only.
// Adds an "Edit texts" app to the Astro dev toolbar and a local POST route that rewrites the edited
// field in the YAML file. Nothing is added to the production build.

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatText } from './format.js';
import { setTextField, FieldError, YAML_OPTIONS } from './yaml-edit.js';

const PACKAGE_NAME = '@jufabre/astro-inline-edit';
const VIRTUAL_CONFIG = 'virtual:astro-inline-edit/config';
const MAX_BODY_BYTES = 100_000;
const MAX_TEXT_LENGTH = 10_000;
const FILE_ID_PATTERN = /^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/i;
const ICON =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

/**
 * @typedef {object} InlineEditOptions
 * @property {string} [collection] content collection holding the texts (default "texts")
 * @property {string} [directory] folder of the YAML files, relative to the project root (default "src/content/texts")
 * @property {string} [route] local route used to save edits (default "/__inline-edit")
 * @property {boolean} [frenchSpacing] non-breaking spaces before : ; ? ! € » and after « (default false)
 * @property {number} [silentReloadMs] after an edit, ignore Astro's full reload for this long (default 2000)
 */

/** @param {any} res @param {number} status @param {object} body */
function respond(res, status, body) {
	res.statusCode = status;
	res.setHeader('Content-Type', 'application/json; charset=utf-8');
	res.end(JSON.stringify(body));
}

/** @param {import('node:http').IncomingMessage} req @returns {Promise<string>} */
function readBody(req) {
	return new Promise((resolve, reject) => {
		let size = 0;
		/** @type {Buffer[]} */
		const chunks = [];
		req.on('data', (chunk) => {
			size += chunk.length;
			if (size > MAX_BODY_BYTES) {
				reject(new FieldError('Request too large.'));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
		req.on('error', reject);
	});
}

/** Only the page served by this dev server may write (protects against another open website). */
function isSameOrigin(/** @type {import('node:http').IncomingMessage} */ req) {
	const origin = req.headers.origin;
	if (!origin) return false;
	try {
		return new URL(origin).host === req.headers.host;
	} catch {
		return false;
	}
}

/** @param {any} request @returns {string | null} error message */
function validate(request) {
	const { file, key, value } = request ?? {};
	if (typeof file !== 'string' || !FILE_ID_PATTERN.test(file)) return 'Invalid file id.';
	if (typeof key !== 'string') return 'Invalid key.';
	if (typeof value !== 'string') return 'The text must be a string.';
	if (value.length > MAX_TEXT_LENGTH) return 'Text too long.';
	return null;
}

/** @param {string} directory @param {string} file */
function resolveFile(directory, file) {
	for (const extension of ['.yaml', '.yml']) {
		const candidate = path.join(directory, file + extension);
		if (existsSync(candidate)) return candidate;
	}
	return null;
}

/**
 * Filters the "full-reload" messages sent to the browser right after an edit: the page is already
 * up to date. Content is still reloaded server-side, only the open page is not refreshed.
 * @param {any} server @param {{ lastWrite: number }} state @param {number} windowMs
 */
function silenceReloadAfterWrite(server, state, windowMs) {
	const channel = server.environments?.client?.hot ?? server.ws;
	if (!channel) return;
	const send = channel.send.bind(channel);
	channel.send = (/** @type {any[]} */ ...args) => {
		const message = args[0];
		const isFullReload = message && typeof message === 'object' && message.type === 'full-reload';
		if (isFullReload && Date.now() - state.lastWrite < windowMs) return;
		return send(...args);
	};
}

/**
 * @param {string} directory @param {{ frenchSpacing: boolean }} settings
 * @param {any} logger @param {{ lastWrite: number }} state
 */
function saveHandler(directory, settings, logger, state) {
	return async (/** @type {any} */ req, /** @type {any} */ res) => {
		if (req.method !== 'POST') return respond(res, 405, { error: 'Method not allowed.' });
		if (!isSameOrigin(req)) return respond(res, 403, { error: 'Origin not allowed.' });
		if (!String(req.headers['content-type']).startsWith('application/json')) {
			return respond(res, 415, { error: 'JSON expected.' });
		}
		try {
			const request = JSON.parse(await readBody(req));
			const invalid = validate(request);
			if (invalid) return respond(res, 400, { error: invalid });

			const filePath = resolveFile(directory, request.file);
			if (!filePath) return respond(res, 404, { error: `File not found: ${request.file}.yaml` });

			state.lastWrite = Date.now();
			const updated = setTextField(await readFile(filePath, 'utf8'), request.key, request.value, YAML_OPTIONS);
			await writeFile(filePath, updated);

			logger.info(`Text updated: ${request.file} → ${request.key}`);
			return respond(res, 200, { ok: true, html: formatText(request.value, settings) });
		} catch (error) {
			if (error instanceof FieldError) {
				logger.warn(error.message);
				return respond(res, 400, { error: error.message });
			}
			logger.error(`Failed to save a text: ${/** @type {Error} */ (error).message}`);
			return respond(res, 500, { error: 'Save failed, see the terminal.' });
		}
	};
}

/** Exposes the settings to the texts helper and the toolbar app. */
function virtualConfigPlugin(/** @type {object} */ config) {
	const resolved = `\0${VIRTUAL_CONFIG}`;
	return {
		name: `${PACKAGE_NAME}:config`,
		resolveId: (/** @type {string} */ id) => (id === VIRTUAL_CONFIG ? resolved : undefined),
		load: (/** @type {string} */ id) => (id === resolved ? `export default ${JSON.stringify(config)};` : undefined),
	};
}

/**
 * @param {InlineEditOptions} [options]
 * @returns {import('astro').AstroIntegration}
 */
export default function inlineEdit(options = {}) {
	const settings = {
		collection: options.collection ?? 'texts',
		directory: options.directory ?? 'src/content/texts',
		route: options.route ?? '/__inline-edit',
		frenchSpacing: options.frenchSpacing ?? false,
		silentReloadMs: options.silentReloadMs ?? 2000,
	};
	/** @type {string | undefined} */
	let directory;

	return {
		name: PACKAGE_NAME,
		hooks: {
			'astro:config:setup': ({ command, config, updateConfig, addDevToolbarApp }) => {
				const editable = command === 'dev';
				updateConfig({
					vite: {
						plugins: [
							virtualConfigPlugin({
								collection: settings.collection,
								route: settings.route,
								frenchSpacing: settings.frenchSpacing,
								editable,
							}),
						],
						// Lets the texts helper import astro:content and the virtual config.
						ssr: { noExternal: [PACKAGE_NAME] },
					},
				});
				if (!editable) return;
				directory = path.join(fileURLToPath(config.root), settings.directory);
				addDevToolbarApp({
					id: 'astro-inline-edit',
					name: 'Edit texts',
					icon: ICON,
					entrypoint: fileURLToPath(new URL('./toolbar-app.js', import.meta.url)),
				});
			},
			'astro:server:setup': ({ server, logger }) => {
				if (!directory) return;
				const state = { lastWrite: 0 };
				silenceReloadAfterWrite(server, state, settings.silentReloadMs);
				server.middlewares.use(settings.route, saveHandler(directory, settings, logger, state));
			},
		},
	};
}
