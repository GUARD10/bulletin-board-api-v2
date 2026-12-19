const { defineConfig } = require("vitest/config");

module.exports = defineConfig({
  test: {
    pool: "threads",
    include: ["tests/**/*.test.ts"],
    env: {
      JWT_SECRET: "temporary-test-secret",
      ALLOWED_ORIGINS: "http://localhost:5173, http://localhost:3000",
      LOG_LEVEL: "silent",
    },
  },
});
