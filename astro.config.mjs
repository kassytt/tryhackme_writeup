import { defineConfig } from 'astro/config';

// 本番ドメイン。Vercel がビルド時に自動で渡す（独自ドメインを設定すればそれが入る）。
// ローカルでは未設定なので、canonical を出力しない。
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  site: domain ? `https://${domain}` : undefined,
  trailingSlash: 'always',
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' } },
  },
});
