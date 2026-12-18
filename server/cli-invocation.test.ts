import { describe, expect, it } from "vitest";

import { cliCommand, cliPrefix } from "./cli-invocation.ts";

describe("cliPrefix", () => {
  it("prints commands the way the CLI was started", () => {
    expect(cliPrefix({}, "/home/me/.npm/_npx/1a2b/node_modules/domi/dist-server/domi.js")).toBe("npx domi");
    expect(cliPrefix({ npm_command: "exec" }, "/repo/node_modules/vitest/vitest.mjs"), "another tool run by npx").toBe("domi");
    expect(cliPrefix({ npm_lifecycle_event: "omb" }, "/repo/server/domi.ts")).toBe("pnpm omb");
    expect(cliPrefix({ OMB_CLI_PREFIX: "docker compose exec omb domi" }, "/app/dist-server/domi.js")).toBe("docker compose exec omb domi");
    expect(cliPrefix({}, "/usr/lib/node_modules/domi/dist-server/domi.js")).toBe("domi");
    expect(cliCommand("pair", {}, "C:\\Users\\me\\AppData\\Local\\npm-cache\\_npx\\9\\node_modules\\domi\\x.js")).toBe("npx domi pair");
  });
});
