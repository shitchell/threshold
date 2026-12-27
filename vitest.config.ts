import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{modules,tools,games,tests}/**/*.test.ts'],
    globalSetup: ['tests/support/homes.ts'],
    setupFiles: ['tests/support/home.ts'],
  },
});
