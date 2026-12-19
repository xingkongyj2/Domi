import { readFileSync } from "node:fs";

const deployedToken = process.env.OMB_TMDB_API_READ_TOKEN?.trim();
const fixtureToken = process.env.OMB_TEST_TMDB_TOKEN;
// Provider subprocesses can inherit the harness environment.
delete process.env.OMB_TMDB_API_READ_TOKEN;
delete process.env.OMB_TEST_TMDB_TOKEN;

export function sharedTmdbToken(): string | undefined {
  if (process.env.OMB_TEST_SEALED_PATH === "1") {
    return process.env.OMB_TEST_INTERNAL_CAPABILITY_KEY ? fixtureToken : undefined;
  }
  if (deployedToken) return deployedToken;
  try { return readFileSync(new URL("./tmdb-token.local", import.meta.url), "utf8").trim() || undefined; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.warn("Could not read the shared TMDB credential file.");
    return undefined;
  }
}
