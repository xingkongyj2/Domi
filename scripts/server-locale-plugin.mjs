import { readFileSync } from "node:fs";

const PREFIXES = ["server.", "serverError.", "chat.notice.", "routines.server.", "approval.held.", "helperIntro.", "place.", "brief.row.", "chat.providerSafety.", "activity.tool.", "activity.app."];
const PACK = /[\\/]src[\\/]locales[\\/]zh\.json$/;

/** The pack with only the server's own keys. */
export function serverLinesOnly(pack) {
  return Object.fromEntries(Object.entries(pack).filter(([key]) => PREFIXES.some((prefix) => key.startsWith(prefix))));
}

export const serverLocalePlugin = {
  name: "server-locale",
  setup(build) {
    build.onLoad({ filter: PACK }, (args) => ({
      contents: JSON.stringify(serverLinesOnly(JSON.parse(readFileSync(args.path, "utf8")))),
      loader: "json",
    }));
  },
};
