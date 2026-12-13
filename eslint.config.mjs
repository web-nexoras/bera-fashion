import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "node_modules/**", "next-env.d.ts", "e2e-screenshots/**", "playwright-report/**", "test-results/**"]),
]);
