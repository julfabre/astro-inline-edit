import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
	texts: defineCollection({
		loader: glob({ pattern: '**/*.yaml', base: './src/content/texts' }),
		schema: z.record(z.string(), z.unknown()),
	}),
};
