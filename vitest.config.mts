import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // the code reads its settings when it is imported, the database is never opened in these tests
    env: {
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://localhost:27017/dinevale-test",
      BETTER_AUTH_URL: "http://localhost:3000",
      CLIENT_URL: "http://localhost:3000",
    },
  },
});
