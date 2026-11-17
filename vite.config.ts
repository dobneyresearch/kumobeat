import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022' },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
