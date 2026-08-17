// @ts-check
import tseslint from "typescript-eslint";

/** Shared ESLint config for the plain-TypeScript workspace packages (domain, geo-data). apps/web has its own (Next.js-generated) config. */
export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/*.test.ts"],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
);
