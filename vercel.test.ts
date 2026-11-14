import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

it("routes API traffic to FastAPI and other paths to Next.js services", () => {
  const config = JSON.parse(readFileSync(resolve("vercel.json"), "utf8")) as {
    services?: Record<string, {
      entrypoint?: string;
      framework?: string;
      functions?: Record<string, { excludeFiles?: string }>;
      root?: string;
    }>;
    rewrites?: Array<{
      destination: { service: string };
      source: string;
    }>;
  };

  expect(config.services?.frontend).toMatchObject({ root: "frontend", framework: "nextjs" });
  expect(config.services?.backend).toMatchObject({
    root: ".",
    framework: "fastapi",
    entrypoint: "api.index:app",
  });
  expect(config.services?.backend?.functions?.["api/index.py"]?.excludeFiles).toContain(
    "frontend/**",
  );
  expect(config.rewrites).toEqual([
    { source: "/api/(.*)", destination: { service: "backend" } },
    { source: "/(.*)", destination: { service: "frontend" } },
  ]);
});
