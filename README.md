# @jufabre/astro-inline-edit

Edit your Astro site's texts **directly on the page**, in dev mode.

Texts live in YAML files in your repository. Run `astro dev`, click the pencil in the Astro dev
toolbar, click any text, type, press Enter: the YAML file is rewritten (comments and formatting
kept) and the page updates instantly, without a reload. Commit and push as usual.

- No CMS, no database, no account
- No React, no UI framework
- Nothing added to the production build
- Works with a static site, any host

## Install

```sh
npx astro add @jufabre/astro-inline-edit
```

or `npm install @jufabre/astro-inline-edit` and add the integration yourself:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import inlineEdit from '@jufabre/astro-inline-edit';

export default defineConfig({
  integrations: [inlineEdit()],
});
```

## Setup

**1. Declare a content collection for the texts** (one YAML file per page):

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
  texts: defineCollection({
    loader: glob({ pattern: '**/*.yaml', base: './src/content/texts' }),
    schema: z.record(z.string(), z.unknown()),
  }),
};
```

**2. Write your texts:**

```yaml
# src/content/texts/home.yaml
hero:
  title: |-
    Fresh bread,
    [every single morning.]{.accent}
  text: >-
    A long paragraph can be folded on several lines in the file,
    it is displayed as a single paragraph.
  features:
    - No CMS
    - No React
```

**3. Use them in your pages:**

```astro
---
import { getTexts } from '@jufabre/astro-inline-edit/texts';

const { t, raw, list } = await getTexts('home');
---

<title>{raw('hero.title')}</title>
<h1 set:html={t('hero.title')} />
<p set:html={t('hero.text')} />
<ul>
  {list('hero.features').map((_, i) => <li set:html={t(`hero.features.${i}`)} />)}
</ul>
```

| Function | Returns |
|---|---|
| `t(key)` | Formatted HTML, to use with `set:html`. **Editable on the page in dev.** |
| `raw(key)` | Plain text, for attributes and `<title>` |
| `list(key)` | An array (cards, links, bullet points) |
| `value(key)` | Any value (number, boolean) |

Keys are dotted paths: `hero.title`, `cards.2.text`. A missing key fails the build with the file
and key name.

## Editing on the page

1. `npm run dev` and open your site.
2. Click the pencil **Edit texts** in the Astro dev toolbar. Editable texts get a dashed outline.
3. Click a text. It shows its source (with the formatting marks below).
4. **Enter** saves · **Shift + Enter** inserts a line break · **Escape** cancels.

## Formatting

| In the YAML | On the page |
|---|---|
| `[words]{.accent}` | `<span class="accent">words</span>` (any class name) |
| `[words](/page)` | `<a href="/page">words</a>` (`/`, `#`, `http(s)://`, `mailto:`, `tel:` only) |
| a line break | `<br>` |

HTML in texts is escaped. Since the spans are inserted with `set:html`, style them with
`:global(.accent)` in a component's scoped `<style>`.

### YAML in a nutshell

- `>-` (folded block): line breaks in the file become spaces. Use it for paragraphs.
- `|-` (literal block): line breaks are kept and become `<br>`. Use it to break a title on purpose.
- Quote a one-line text if it contains `: ` or starts with `[`, `{`, `#`, `&`, `*`, `!`, `|`, `>`, `%`, `@`.
  The editor does it for you.

## Options

```js
inlineEdit({
  collection: 'texts',            // content collection holding the texts
  directory: 'src/content/texts', // where the YAML files are, from the project root
  route: '/__inline-edit',        // local route used to save edits
  frenchSpacing: false,           // non-breaking spaces before : ; ? ! € » and after «
  silentReloadMs: 2000,           // after an edit, Astro's full reload is skipped for this long
});
```

## Keeping diffs clean

The editor writes YAML with fixed settings (lines wrapped at 100 characters). To make sure an edit
only changes the edited lines in Git, normalize your files once:

```js
import { normalizeYaml } from '@jufabre/astro-inline-edit/yaml-edit';
```

or simply edit any text once with the editor and commit the result.

## Security

The save route only exists in `astro dev`. It refuses requests from another origin, only accepts
existing YAML files of the configured folder, and only changes existing text fields.

## How it works

- `getTexts()` reads the entry from your content collection. In dev, each text is wrapped in an
  `<inline-text data-file data-key data-source>` element.
- The dev toolbar app makes these elements editable and posts the new text to the local route.
- The route rewrites the field with the [`yaml`](https://eemeli.org/yaml/) library and returns the
  formatted HTML, which replaces the text in place. The full reload Astro sends after a content
  change is skipped for a short time, so the page doesn't flash.

Try it in [`example/`](./example): `cd example && npm install && npm run dev`.

## License

MIT © JuF
