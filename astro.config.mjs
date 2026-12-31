import { defineConfig } from 'astro/config';

// 公開 URL。Cloudflare のビルド変数 SITE_URL で渡す（例: https://example.com）。
// 未設定でもビルドでき、その場合は canonical を出力しない。
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  trailingSlash: 'always',
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' } },
  },
});
