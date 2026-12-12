import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // src/core is pure TypeScript: no React, Next or AI SDK (CLAUDE.md, spec §5).
  // Also enforced by tests/core/boundary.test.ts.
  {
    files: ["src/core/**/*.{ts,tsx,mts}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["react", "react-dom", "next", "ai"].map((name) => ({
            name,
            message: "src/core must not import React, Next or the AI SDK; inject AI via Proposer/Verifier.",
          })),
          patterns: [
            {
              group: ["react/*", "react-dom/*", "next/*", "ai/*", "@ai-sdk/*"],
              message: "src/core must not import React, Next or the AI SDK; inject AI via Proposer/Verifier.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Third-party OCR files copied from node_modules (scripts/copy-ocr-assets.mjs).
    "public/ocr/**",
    "public/asr/**",
    "playwright-report/**",
    "test-results/**",
    // Vendored third-party tooling (Impeccable skill scripts, design working files).
    ".claude/**",
    ".impeccable/**",
  ]),
]);

export default eslintConfig;
