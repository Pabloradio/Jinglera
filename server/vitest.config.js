import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./migrations');
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.toml' },
        miniflare: {
          // Test-only values: the real secrets live in Cloudflare.
          bindings: {
            TEST_MIGRATIONS: migrations,
            GOOGLE_CLIENT_SECRET: 'test-secret',
            TOKEN_KEY: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=',
            EMAIL_PEPPER: 'Hx4dHBsaGRgXFhUUExIREA8ODQwLCgkIBwYFBAMCAQA=',
          },
        },
      }),
    ],
    test: { setupFiles: ['./test/setup.js'] },
  };
});
