import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    settings: {
      next: {
        rootDir: ["./frontend"],
      },
    },
  },
  globalIgnores([".next/**", "frontend/.next/**", "node_modules/**", "frontend/node_modules/**", "coverage/**"]),
]);
