import { defineConfig } from 'astro/config';
import inlineEdit from '@jufabre/astro-inline-edit';

export default defineConfig({
	integrations: [inlineEdit()],
});
