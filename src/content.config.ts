import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineCollection } from 'astro:content';
import type { Loader, LoaderContext } from 'astro/loaders';
import { z } from 'astro/zod';
import { parseWriteup } from './lib/writeup.mjs';

function writeupLoader(): Loader {
  return {
    name: 'writeup-loader',
    async load(context: LoaderContext) {
      const dir = fileURLToPath(new URL('rooms/', context.config.root));

      const loadAll = async () => {
        const files = (await readdir(dir)).filter((f) => f.endsWith('.md'));
        const entries = await Promise.all(
          files.map(async (file) => {
            const { id, body, data } = parseWriteup(await readFile(resolve(dir, file), 'utf8'), file);
            return {
              id,
              body,
              data: await context.parseData({ id, data }),
              rendered: await context.renderMarkdown(body),
              digest: context.generateDigest(body + JSON.stringify(data)),
            };
          }),
        );
        context.store.clear();
        for (const entry of entries) context.store.set(entry);
      };

      await loadAll();

      // 開発サーバーでは、記事の追加・編集・削除をその場で反映する
      context.watcher?.add(dir);
      context.watcher?.on('all', async (_event, path) => {
        if (resolve(dirname(path)) !== resolve(dir) || !basename(path).endsWith('.md')) return;
        try {
          await loadAll();
        } catch (error) {
          context.logger.error(error instanceof Error ? error.message : String(error));
        }
      });
    },
  };
}

const rooms = defineCollection({
  loader: writeupLoader(),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    difficulty: z.string(),
    genres: z.array(z.string()),
    target: z.string(),
    tools: z.string(),
  }),
});

export const collections = { rooms };
