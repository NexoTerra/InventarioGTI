import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    env: {
      STORAGE_DIR: "storage-test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://gti:gti@localhost:5432/inventario_gti_test",
    },
    globalSetup: ["./tests/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
