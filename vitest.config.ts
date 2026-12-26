import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{modules,tools,games,tests}/**/*.test.ts'],
  },
});
