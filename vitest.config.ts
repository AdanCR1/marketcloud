import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    {
      name: 'mock-cloudflare-workers',
      resolveId(id) {
        if (id === 'cloudflare:workers') return '\0cloudflare:workers';
      },
      load(id) {
        if (id === '\0cloudflare:workers') {
          return 'export const env = {};';
        }
      },
    },
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/browser/**', 'node_modules/**', 'dist/**'],
  },
});
