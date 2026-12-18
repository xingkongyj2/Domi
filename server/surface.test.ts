import { describe, expect, it } from "vitest";

import englishCatalog from "../src/locales/en.json" with { type: "json" };
import { chosenPin, cloudPlaceRefusal, computerSelectionPrompt, computerSkippedNote, computerToolsRefusal, handoffUsesOwnCloud, failedOnHostPath, isHandedWork, namesHostPath, ownCloudStateWithin, parseSurface, pinSource, placeUnavailable, resolveSurface, surfaceOfComputerKind, surfacePrompt, thisComputerSwitch, whereWorksControl } from "./surface.ts";

describe("isHandedWork", () => {
  it("counts only work another bot handed over: not a person's own resumed root, not a consult", () => {
    expect(isHandedWork({ parentId: "root-1", mode: "work" })).toBe(true);
    expect(isHandedWork({ mode: "work" })).toBe(false);
    expect(isHandedWork({ parentId: "root-1", mode: "consult" })).toBe(false);
    expect(isHandedWork(undefined)).toBe(false);
  });
});

describe("ownCloudStateWithin", () => {
  it("answers with the cloud computer's state, and marks a failed or slow lookup as unavailable", async () => {
    await expect(ownCloudStateWithin(Promise.resolve({ box: { state: "stopped" } }))).resolves.toEqual({ state: "stopped", unavailable: false });
    await expect(ownCloudStateWithin(Promise.resolve({ box: null }))).resolves.toEqual({ state: undefined, unavailable: false });
    await expect(ownCloudStateWithin(Promise.reject(new Error("Boat is down")))).resolves.toEqual({ state: undefined, unavailable: true });
    const started = Date.now();
    await expect(ownCloudStateWithin(new Promise(() => {}), 20)).resolves.toEqual({ state: undefined, unavailable: true });
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("handoffUsesOwnCloud", () => {
  const auto = resolveSurface({ destination: undefined, });
  it("runs handed-off work on Auto on the receiving bot's own cloud computer, awake or asleep", () => {
    expect(handoffUsesOwnCloud({ plan: auto, handoffWork: true, ownCloudState: "running" })).toBe(true);
    expect(handoffUsesOwnCloud({ plan: auto, handoffWork: true, ownCloudState: "archived" })).toBe(true);
  });
  it("never creates one, and leaves a person's own turns and consults alone", () => {
    expect(handoffUsesOwnCloud({ plan: auto, handoffWork: true, ownCloudState: null })).toBe(false);
    expect(handoffUsesOwnCloud({ plan: auto, handoffWork: true, ownCloudState: undefined })).toBe(false);
    expect(handoffUsesOwnCloud({ plan: auto, handoffWork: false, ownCloudState: "running" })).toBe(false);
  });
  it("keeps Works on and a pin as they are", () => {
    for (const plan of [
      resolveSurface({ destination: "cloud", }),
      resolveSurface({ destination: "local", }),
      resolveSurface({ destination: "off", }),
      resolveSurface({ destination: undefined, pinnedSurface: "cloud", }),
      resolveSurface({ destination: undefined, pinnedSurface: "local", }),
    ]) expect(handoffUsesOwnCloud({ plan, handoffWork: true, ownCloudState: "running" })).toBe(false);
  });
});

describe("pinSource", () => {
  it("counts a turn's own pin to the place Works on names as Works on, so This computer is not asked for again", () => {
    expect(pinSource("local", { surfaceSource: "auto" }, "local")).toBe("works-on");
    expect(pinSource("local", { surfaceSource: "auto" }, undefined)).toBe("auto-pin");
    expect(pinSource("local", { surfaceSource: "auto" }, "cloud")).toBe("auto-pin");
    expect(pinSource("local", { surfaceSource: "user" }, "local")).toBe("pin");
    expect(pinSource("local", {}, undefined)).toBe("pin");
    expect(pinSource("local", undefined, "cloud")).toBe("pin");
  });
});

describe("chosenPin", () => {
  // The browser's tools are loaded up front where the browser is the chosen place: decided on that alone, the turn that
  // pinned the browser on its own hands the next turn the browser exactly as it was handed itself.

  it("leaves out a pin a turn made on its own, and keeps the person's", () => {
    expect(chosenPin(undefined)).toBeUndefined();
    expect(chosenPin({ surface: "cloud", surfaceSource: "auto" })).toBeNull();
    expect(chosenPin({ surface: "cloud", surfaceSource: "user" })).toBe("cloud");
    expect(chosenPin({ surface: "local" })).toBe("local");
  });

});

describe("resolveSurface", () => {

  it("a thread a bot opened is marked, and gets the same places as a person's", () => {
    for (const destination of ["cloud", "local"] as const) {
      expect(resolveSurface({ destination,  botOpened: true })).toEqual({ computer: destination,  pinned: null, note: "", botOpened: true });
      expect(resolveSurface({ destination,  botOpened: true })).toMatchObject({ computer: destination, });
    }
    expect(resolveSurface({ destination: undefined, pinnedSurface: "cloud",  botOpened: true })).toMatchObject({ computer: "cloud",  pinned: "cloud" });
    expect(resolveSurface({ destination: undefined,  botOpened: true })).toMatchObject({ computer: undefined,  botOpened: true });
    expect(resolveSurface({ destination: "off",  botOpened: true })).toMatchObject({ computer: "off", });
  });

  it("a Problems to look at turn that lost its computer is told why and that it has none", () => {
    const note = computerSkippedNote("The team's cloud computer is missing; explicitly create or retry it from the Team map.");
    expect(note).toMatch(/^ This turn answers a Team incidents report and your computer could not be prepared for it \(The team's cloud computer is missing; explicitly create or retry it from the Team map\), so no computer is mounted/);
    expect(note).toMatch(/never claim to have checked that computer yourself\.$/);
    expect(surfacePrompt({ computer: null, }, { note })).toBe(note);
  });

  it("Off is the one setting a conversation pin cannot override", () => {
    expect(resolveSurface({ destination: "off", pinnedSurface: "cloud", }))
      .toMatchObject({ computer: "off",  pinned: null });
    expect(resolveSurface({ destination: "off", pinnedSurface: "cloud", }))
      .toMatchObject({ computer: "off",  pinned: null });
  });

  it("a conversation pin wins over the bot's default, whatever that default is", () => {
    expect(resolveSurface({ destination: "cloud", pinnedSurface: "cloud", }))
      .toEqual({ computer: "off",  pinned: "browser", note: "" });
    for (const destination of ["local", undefined] as const) {
      for (const pin of ["cloud", "local"] as const) {
        expect(resolveSurface({ destination, pinnedSurface: pin, }))
          .toEqual({ computer: pin,  pinned: pin, note: "" });
      }
    }
  });

});

describe("surfacePrompt", () => {

  it("starts a new task on the computer where the bot already saw its site signed in, without a check that would start it", () => {
    const text = surfacePrompt({ computer: "cloud", });
    const label = "the cloud computer";
    expect(text).toContain(`When you pick the surface for a new task and the user did not name a place, if you already saw its site signed in on ${label} with the account it needs, pick ${label} instead of the Browser tab, unless the task needs something already in the Browser tab, such as a cart; if the site turns out signed out on ${label}, use the Browser tab when it is signed in there.`);
    expect(text).not.toMatch(/check whether the site is already signed in/);
    expect(surfacePrompt({ computer: "cloud", })).not.toContain("share sign-ins");
    expect(surfacePrompt({ computer: null, })).not.toContain("share sign-ins");
    expect(surfacePrompt({ computer: "local", })).not.toContain("share sign-ins");
  });

  it("explains unavailable tools, and carries the pin line and the note", () => {
    expect(surfacePrompt({ computer: "cloud", }, { pinned: "cloud" }))
      .toContain("This conversation is pinned to the cloud computer; changing places requires");
    expect(surfacePrompt({ computer: null, }, { note: " NOTE." })).toBe(" NOTE.");
  });

  it.each(["local", "cloud"] as const)("requires observed results on the actual %s tools", (place) => {
    const text = surfacePrompt({ computer: place });
    expect(text).toContain("verify its result before claiming success");
    expect(text).toContain("Announcing an action is not performing it");
    expect(text).toContain("never act on a different computer.");
    expect(text).toContain("use Domi's mounted computer tools first");
    expect(text).toContain("Do not substitute the provider's own desktop");
  });

  it("chooses and starts configured targets through chat instead of requiring menu nudges", () => {
    const text = surfacePrompt({ computer: null, }, { canSelect: true });
    expect(text).toContain("use select_computer with no arguments");
    expect(text).toContain("surface auto instead of asking them to operate the menu");
    expect(text).toContain("highlight the selected target");
    expect(text).toContain("then you must carry out the task");
    expect(text).not.toContain("ask the user to choose and connect a computer");
  });

  // The rules are the same for every turn that may choose, so a turn's system prompt carries them in its cached half; the
  // turn itself says only that it may.
  it("can leave the selection rules to the standing prompt and say only that this turn may choose", () => {
    for (const mounted of [{ computer: null, }, { computer: "cloud", }] as const) {
      const full = surfacePrompt(mounted, { canSelect: true });
      const short = surfacePrompt(mounted, { canSelect: true, selectionRules: false });
      expect(short).toContain("This turn you may choose where to work with select_computer");
      expect(short).not.toContain("use select_computer with no arguments");
      expect(full).toContain("use select_computer with no arguments");
      expect(surfacePrompt(mounted, { selectionRules: false })).toBe(surfacePrompt(mounted, {}));
    }
    const rules = computerSelectionPrompt();
    expect(rules).toContain("on a turn that says you may");
    for (const sentence of ["use select_computer with no arguments", "surface auto instead of asking them to operate the menu", "highlight the selected target",
      "then you must carry out the task", "select_computer can provision one for this computer task"]) {
      expect(rules).toContain(sentence);
      expect(surfacePrompt({ computer: null, }, { canSelect: true })).toContain(sentence);
    }
    const cloud = computerSelectionPrompt({ cloudHome: true });
    expect(cloud).toContain("use select_computer with no arguments");
    expect(cloud).not.toMatch(/Local VM|host desktop/);
  });

  it("keeps explicit destinations and uses a turn-bound switch when supported", () => {
    const text = surfacePrompt({ computer: "local", }, { pinned: "local", canSelect: true });
    expect(text).toContain("select the requested available place");
    expect(text).toContain("changing places requires select_computer");
    expect(text).not.toContain("ask the user to change where this conversation works");
  });

  it("sends the person to the Screen panel, the place control both interface modes show", () => {
    const text = surfacePrompt({ computer: "cloud", }, { pinned: "cloud" });
    expect(text).toContain("explain the mismatch and ask the user to change where this conversation works in the Screen panel");
    expect(text).toContain("changing places requires the user's choice in the Screen panel, not a different tool name");
    expect(text).not.toContain("computer selector");
  });

  it("tells a bot in a thread a bot opened to report back, not to wait for a person at the Screen panel", () => {
    const mismatch = surfacePrompt({ computer: "cloud", }, { botOpened: true });
    expect(mismatch).toContain("tell the bot that gave you this job which place you need and end your turn");
    expect(mismatch).not.toContain("ask the user to change where this conversation works");
    const none = surfacePrompt({ computer: null, }, { botOpened: true });
    expect(none).toContain("tell the bot that gave you this job which place you need and end your turn");
    expect(none).not.toContain("ask the user to choose where this conversation works");
    expect(surfacePrompt({ computer: "cloud", }, { botOpened: true, canSelect: true }))
      .toBe(surfacePrompt({ computer: "cloud", }, { canSelect: true }));
  });

  const mounts: Array<{ computer: "cloud" | null; browser: boolean }> = [
    { computer: "cloud", }, { computer: null, }, { computer: "cloud", }, { computer: null, },
  ];
  const shapes = mounts.flatMap((mounted) => ([{}, { canSelect: true }, { canSelect: true, pinned: "cloud" }] as Array<{ canSelect?: boolean; pinned?: "cloud" }>)
    .map((opts) => ({ mounted, opts })));

  // A Cloud conversation on Auto, pinned to the cloud computer by an earlier turn, with the person's PC lent with its
  // screen and Chrome: the paragraph said everything on screen happens on the cloud computer and that their own computer
  // could not be reached, so the bot told them it couldn't use their PC.
  it("tells a Cloud home's bots their lent computer is reached through shared_computer, whatever place is mounted", () => {
    const lent = [{ name: "OFFICE-PC", platform: "win32" as const }];
    for (const { mounted, opts } of shapes) {
      const text = surfacePrompt(mounted, { ...opts, cloudHome: true, ownComputer: lent });
      const where = JSON.stringify({ mounted, opts });
      expect(text, where).not.toContain("cannot be reached from here");
      expect(text, where).not.toContain("Everything you do on screen happens");
      expect(text, where).not.toContain("You cannot open apps, click, or inspect a screen");
      expect(text, where).toContain("Their PC (OFFICE-PC) is reached only through shared_computer, never select_computer: when they ask for something on it, check list_shared_computers, then use shared_computer on it (computer_tools, then computer_call, for its apps and screen), whatever this conversation is pinned to.");
      expect(text, where).toContain("If list_shared_computers says this conversation can't use it, or that it doesn't lend what you need, say so in one sentence");
      if (mounted.computer || mounted.browser) expect(text, where).toContain("and their PC (OFFICE-PC) is not one of these places");
    }
    const pinned = surfacePrompt({ computer: "cloud", }, { pinned: "cloud", canSelect: true, cloudHome: true, ownComputer: lent });
    expect(pinned).toContain(" The screen tools mounted this turn work on the cloud computer, through its own browser");
    expect(pinned).toContain("say so in one sentence and don't do it on the cloud computer instead unless they ask.");
    expect(surfacePrompt({ computer: null, }, { cloudHome: true, ownComputer: lent })).toContain("no desktop computer is mounted this turn");
    // Never lent yet: still their own computer, reached the same way once it is.
    expect(surfacePrompt({ computer: "cloud", }, { cloudHome: true, ownComputer: [] })).toContain("Their own computer is reached only through shared_computer");
  });

  it("still says the person's computer can't be reached when the turn has no shared-computer tools", () => {
    for (const { mounted, opts } of shapes.filter(({ mounted }) => mounted.computer || mounted.browser)) {
      const text = surfacePrompt(mounted, { ...opts, cloudHome: true });
      expect(text).toContain("the user's own computer cannot be reached from here");
      expect(text).not.toContain("shared_computer");
    }
  });

  it("leaves every other server's paragraph exactly as it was", () => {
    for (const { mounted, opts } of shapes) {
      expect(surfacePrompt(mounted, { ...opts, cloudHome: false })).toBe(surfacePrompt(mounted, opts));
      // Lending to a desktop server names no Cloud: its own computer is "this computer".
      expect(surfacePrompt(mounted, { ...opts, ownComputer: [{ name: "OFFICE-PC", platform: "win32" }] })).toBe(surfacePrompt(mounted, opts));
    }
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: true }))
      .toContain("this computer is the user's host, the cloud computer is remote");
  });

  it("tells a self-hosted server's bots a computer lent to it is reached through shared_computer", () => {
    const lent = [{ name: "Studio", platform: "darwin" as const }];
    const cloud = surfacePrompt({ computer: "cloud", }, { canSelect: true, lentToServer: lent });
    expect(cloud).toContain("Their Mac (Studio) is reached only through shared_computer, never select_computer: when they ask for something on it, check list_shared_computers, then use shared_computer on it");
    expect(cloud).toContain("say so in one sentence and don't do it on the cloud computer instead unless they ask.");
    for (const { mounted, opts } of shapes) {
      expect(surfacePrompt(mounted, { ...opts, lentToServer: lent })).toContain("Their Mac (Studio) is reached only through shared_computer");
      // Nothing lent, or a Cloud home (which says it from ownComputer): no change.
      expect(surfacePrompt(mounted, { ...opts, lentToServer: [] })).toBe(surfacePrompt(mounted, opts));
      expect(surfacePrompt(mounted, { ...opts, cloudHome: true, lentToServer: lent })).toBe(surfacePrompt(mounted, { ...opts, cloudHome: true }));
    }
    // Nothing mounted: the lent computer is still reachable, so the paragraph never says no screen can be reached.
    const none = surfacePrompt({ computer: null, }, { lentToServer: lent });
    expect(none).not.toContain("You cannot open apps, click, or inspect a screen through Domi.");
    expect(none).toContain("No place's tools can open apps, click, or inspect a screen this turn.");
    expect(surfacePrompt({ computer: "local", }, { lentToServer: lent })).toContain("Their Mac (Studio) is reached only through shared_computer");
  });

  // With This computer pickable too, the own-files line said the person's files are on this computer and never on a
  // shared computer: a file on the lent Mac got two routes, one of them the server host.
  it("gives a file on a computer lent to a self-hosted server one route, shared_computer", () => {
    const lent = [{ name: "Studio", platform: "darwin" as const }];
    const thisComputer = { bot: "Ada", platform: "linux" as const };
    const both = surfacePrompt({ computer: "cloud", }, { canSelect: true, lentToServer: lent, thisComputer });
    expect(both).not.toContain("never one of the shared computers");
    expect(both).not.toContain("or \"my PC\") is on this computer");
    expect(both).toContain("A file or folder at a path of this computer (a path such as /home/…) is on this computer, which the cloud computer cannot reach.");
    expect(both).toContain("A file or folder on their Mac (Studio) is on that computer: reach it only through shared_computer, as above. When they don't say which computer a file is on, ask in one line.");
    // Nothing lent: the own-files line is unchanged.
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: true, lentToServer: [], thisComputer }))
      .toBe(surfacePrompt({ computer: "cloud", }, { canSelect: true, thisComputer }));
  });

  it("with a lent computer and no place set, says to use it for desktop apps, and offers This computer only where the app runs", () => {
    const lent = [{ name: "OFFICE-PC", platform: "win32" as const }];
    const vps = { bot: "Ada", platform: "linux" as const, desktopApp: false };
    const none = surfacePrompt({ computer: null, }, { canSelect: true, lentToServer: lent, thisComputer: vps, worksOnAuto: true });
    expect(none).toContain("No other computer is set for this conversation: for desktop apps, use their PC (OFFICE-PC) through shared_computer, and don't select a cloud computer or another place for it unless they ask.");
    expect(none).not.toContain("switch it to This computer");
    expect(surfacePrompt({ computer: null, }, { canSelect: true, lentToServer: lent, thisComputer: { ...vps, desktopApp: true }, worksOnAuto: true })).toContain("switch it to This computer");
    // Works on Off (which refuses the lent screen) or a place the person chose that isn't running: not told to use the PC.
    expect(surfacePrompt({ computer: null, }, { canSelect: false, lentToServer: lent, worksOnAuto: false })).not.toContain("No other computer is set");
    // A place chosen or pinned: the person picked it, so only the existing lines speak.
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: true, lentToServer: lent, worksOnAuto: true })).not.toContain("No other computer is set");
    expect(surfacePrompt({ computer: null, }, { pinned: "browser", lentToServer: lent, worksOnAuto: true })).not.toContain("No other computer is set");
    // Nothing lent: unchanged.
    expect(surfacePrompt({ computer: null, }, { canSelect: true, lentToServer: [], worksOnAuto: true })).not.toContain("No other computer is set");
  });
});

describe("surface parsing", () => {
  it("accepts only the three surfaces off the wire", () => {
    expect(parseSurface("browser")).toBe("browser");
    expect(parseSurface("cloud")).toBe("cloud");
    expect(parseSurface("local")).toBe("local");
    expect(parseSurface("vm")).toBeUndefined();
    expect(parseSurface("box")).toBeUndefined();
    expect(parseSurface(42)).toBeUndefined();
    expect(parseSurface(undefined)).toBeUndefined();
  });

  it("folds both cloud backends into one surface", () => {
    expect(surfaceOfComputerKind("box")).toBe("cloud");
    expect(surfaceOfComputerKind("vps")).toBe("cloud");
    expect(surfaceOfComputerKind("local")).toBe("local");
    expect(surfaceOfComputerKind(null)).toBeNull();
  });
});

describe("cloudPlaceRefusal", () => {
  const engine = (patch: { computerMcp?: boolean }) => ({ name: "Llama", ...patch });

  it("lets every engine with computer tools use the cloud computer, whatever it runs on", () => {
    expect(cloudPlaceRefusal(engine({ computerMcp: true }), "works-on", "Scout")).toBeNull();
    expect(cloudPlaceRefusal(engine({ computerMcp: true }), "routine", "Scout")).toBeNull();
  });

  it("refuses an engine without computer tools as one state, its fix the same whatever the source", () => {
    const refused = cloudPlaceRefusal(engine({ computerMcp: false }), "works-on", "Scout")!;
    expect(refused).toMatchObject({ name: "PlaceUnavailableError", place: "cloud", row: { state: "cc-cannot", params: { bot: "Scout", model: "Llama" }, source: "works-on" } });
    expect(refused.message).toBe("Llama can't use a desktop. Choose a model that can, such as Claude or ChatGPT. Choose another model in Scout's settings.");
    for (const source of ["pin", "routine", "room"] as const) {
      expect(cloudPlaceRefusal(engine({}), source, "Scout")?.message).toBe(refused.message);
    }
  });
});

describe("computerToolsRefusal", () => {
  it("refuses a Tool selection without the computer with one action: the setting that changes it", () => {
    const refused = computerToolsRefusal({ deny: ["mcp:computer:*"] }, "works-on", "Scout")!;
    expect(refused).toMatchObject({ name: "PlaceUnavailableError", place: "cloud", row: { state: "cc-tools-off", params: { bot: "Scout" }, source: "works-on" } });
    const line = "What Scout can use doesn't include a desktop. Change what Scout can use in its settings.";
    expect(refused.message).toBe(line);
    for (const source of ["pin", "routine", "room"] as const) {
      expect(computerToolsRefusal({ allow: ["native:*"] }, source, "Scout")?.message).toBe(line);
    }
    expect(computerToolsRefusal({ allow: ["native:*"] }, "auto-pin", "Scout")?.message)
      .toBe("What Scout can use doesn't include a desktop. This conversation is back on Auto. Change what Scout can use in its settings.");
  });

  it("lets every selection that keeps a computer tool through", () => {
    expect(computerToolsRefusal(undefined, "works-on", "Scout")).toBeNull();
    expect(computerToolsRefusal({ allow: ["native:*", "mcp:computer:screenshot"] }, "works-on", "Scout")).toBeNull();
    expect(computerToolsRefusal({ deny: ["mcp:computer:exec"] }, "works-on", "Scout")).toBeNull();
  });
});

describe("placeUnavailable", () => {
  it("words a passing cause's way on by where the place came from, and never says Set Works on to Auto", () => {
    const cause = (source: "works-on" | "pin" | "auto-pin" | "routine" | "room") =>
      placeUnavailable("cloud", { state: "cc-no-start", params: { bot: "Scout" }, source }).message;
    expect(cause("works-on")).toBe("Scout's cloud desktop didn't start. Try again.");
    expect(cause("pin")).toBe("Scout's cloud desktop didn't start. Clear this conversation's place in the composer to continue.");
    expect(cause("auto-pin")).toBe("Scout's cloud desktop didn't start. This conversation is back on Auto. Send your message again.");
    expect(cause("routine")).toBe("Scout's cloud desktop didn't start. Change where this routine runs.");
    expect(cause("room")).toBe("Scout's cloud desktop didn't start.");
    expect(placeUnavailable("cloud", { state: "place-failed", params: { bot: "Scout", cause: "The cloud desktop isn't ready." }, source: "works-on" }))
      .toMatchObject({ name: "PlaceUnavailableError", place: "cloud", message: "The cloud desktop isn't ready. Check it in the Screen panel." });
  });

  it("keeps the whole cause: no row cuts it", () => {
    const long = `${"x".repeat(400)}.`;
    expect(placeUnavailable("cloud", { state: "place-failed", params: { bot: "Scout", cause: long }, source: "works-on" }).message)
      .toBe(`${long} Check it in the Screen panel.`);
  });
});

describe("a connected app before any screen", () => {
  const RULE = "When a connected app can do the task, use it before any browser or screen. If that app is refused or fails, say so in one plain line with what fixes it (connecting it, or who can), and ask before doing the task on a screen instead.";
  it("is not said where nothing on a screen can be done", () => {
    expect(surfacePrompt({ computer: null, })).not.toContain(RULE);
  });
});

describe("files on this computer while the bot works elsewhere", () => {
  const ON_CLOUD_DESKTOP = { thisComputer: { bot: "Ada", platform: "win32" as const } };

  it("names the real control, in the words the app shows", () => {
    const catalog = englishCatalog as Record<string, string>;
    const control = whereWorksControl("Ada");
    expect(control).toContain(catalog["chat.botScreen"]);
    expect(control).toContain(catalog["computer.simple.whereWorks"]!.replace("{name}", "Ada"));
    expect(control).toContain(catalog["vm.dest.local"]);
    expect(thisComputerSwitch({ place: "cloud", bot: "Ada", canSelect: false })).toContain(catalog["place.cloud"]);
  });

  it("tells a bot that can switch to offer it in one line and call select_computer, with the person's own way if that is refused", () => {
    const text = thisComputerSwitch({ place: "cloud", bot: "Ada", canSelect: true });
    expect(text).toBe("This bot works on its Cloud desktop, not on this computer. To use files on this computer, switch it to This computer: "
      + "say so in one line, call select_computer with surface \"local\", then end your turn; the request continues on this computer by itself, "
      + "and the person allows it with one tap unless they gave you Full access. "
      + "If select_computer refuses, ask the person to open Bot's screen in this chat and choose This computer under “Where Ada works”. "
      + "No other setting or menu does this, so never name one.");
  });

  it("lets a person's own request keep This computer as the bot's Works on through the settings it changes from chat", () => {
    const text = thisComputerSwitch({ place: "cloud", bot: "Ada", canSelect: true, botId: "bot-7" });
    expect(text).toContain("When the person asks you to keep using this computer, also keep it there: "
      + "app_settings set, id \"bots.settings\", value {\"botId\":\"bot-7\",\"computer\":\"local\"}; it applies at once with Undo.");
    // An allow-once tap is for one request; a turn that is not the person's own line never hears of a lasting move.
    expect(text).not.toContain("says yes");
    expect(thisComputerSwitch({ place: "cloud", bot: "Ada", canSelect: false, botId: "bot-7" })).not.toContain("app_settings");
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: false, thisComputer: { bot: "Ada", botId: "bot-7", platform: "win32" } }))
      .not.toContain("app_settings");
  });

  it("gives a bot that cannot switch only the person's control, never a tool it lacks", () => {
    const text = thisComputerSwitch({ place: "cloud", bot: "Ada", canSelect: false });
    expect(text).toContain("This bot works on its Cloud desktop, not on this computer.");
    expect(text).toContain("switch it to This computer: ask the person to open Bot's screen in this chat and choose This computer under “Where Ada works”.");
    expect(text).not.toContain("select_computer");
    expect(thisComputerSwitch({ place: null, bot: "Ada", canSelect: false })).toMatch(/^This bot does not work on this computer this turn\./);
  });

  it("offers the switch in the prompt of a bot on its Cloud desktop, for any engine", () => {
    const text = surfacePrompt({ computer: "cloud", }, { canSelect: true, ...ON_CLOUD_DESKTOP });
    expect(text).toContain("A file or folder on the person's own computer (a path such as C:\\Users\\…, their Desktop, Documents, Downloads or OneDrive, or \"my PC\") is on this computer, which the cloud computer cannot reach");
    expect(text).toContain("call select_computer with surface \"local\", then end your turn");
    expect(text).toContain("“Where Ada works”");
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: true, thisComputer: { bot: "Ada", botId: "bot-7", platform: "win32" } }))
      .toContain("{\"botId\":\"bot-7\",\"computer\":\"local\"}");
    expect(text).not.toMatch(/Settings →/);
    const browserOnly = surfacePrompt({ computer: null, }, { canSelect: false, thisComputer: { bot: "Ada", platform: "darwin" } });
    expect(browserOnly).toContain("a path such as /Users/…");
    expect(browserOnly).toContain("ask the person to open Bot's screen in this chat and choose This computer under “Where Ada works”");
    expect(browserOnly).not.toContain("select_computer with surface");
  });

  it("says nothing of it on this computer, on a Cloud home, to a bot only bots drive, or where This computer is not offered", () => {
    const sentence = "A file or folder on the person's own computer";
    expect(surfacePrompt({ computer: "local", }, { canSelect: true, ...ON_CLOUD_DESKTOP })).not.toContain(sentence);
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: true, cloudHome: true, ...ON_CLOUD_DESKTOP })).not.toContain(sentence);
    expect(surfacePrompt({ computer: "cloud", }, { botOpened: true, ...ON_CLOUD_DESKTOP })).not.toContain(sentence);
    expect(surfacePrompt({ computer: "cloud", }, { canSelect: true })).not.toContain(sentence);
  });

  it("recognises a path only this computer's own disk has, by the platform it runs on", () => {
    for (const command of [
      "mkdir -p \"C:\\Users\\ana\\OneDrive\\Reports\"", "cp report.pdf C:/Users/ana/Desktop/", "dir %USERPROFILE%\\Documents",
      "type %OneDriveConsumer%\\notes.txt", "copy a.txt \\\\nas\\share\\a.txt",
    ]) expect(namesHostPath(command, "win32"), command).toBe(true);
    for (const command of [
      "ls /home/cua/workspace", "curl -s https://example.com/a:b", "echo \"ratio 3:1\"", "python3 make_report.py",
    ]) expect(namesHostPath(command, "win32"), command).toBe(false);
    expect(namesHostPath("cat '/Users/ana/Library/Mobile Documents/notes.txt'", "darwin")).toBe(true);
    expect(namesHostPath("ls /home/cua/Users/x", "darwin")).toBe(false);
    expect(namesHostPath("ls /home/ana/Documents", "linux")).toBe(true);
    for (const command of ["ls /home/cua/workspace && ls /home/cua", "cd /home/cua&&ls", "cd /home/cua;ls", "(cd /home/cua)", "PATH=/home/cua:/usr/bin make", "ls /home/*"]) {
      expect(namesHostPath(command, "linux"), command).toBe(false);
    }
    expect(namesHostPath("cat /home/cua.backup/x", "linux")).toBe(true);
    expect(namesHostPath(undefined, "win32")).toBe(false);
  });
});

describe("a vm_exec command that names this computer's own paths", () => {
  const failed = { exitCode: 1, timedOut: false };
  const ran = { exitCode: 0, timedOut: false };

  it("runs as written when it only mentions one, so writing or passing such a path along is never refused", () => {
    for (const [command, platform] of [
      ["echo 'C:\\Users\\x' > notes.txt", "win32"], ["docker -v d:/data:/data alpine true", "win32"], ["printf a:/b", "win32"],
      ["cat <<'EOF' > readme.md\nCopy it to /Users/you/Desktop\nEOF", "darwin"],
    ] as const) {
      expect(failedOnHostPath(command, ran, platform), command).toBe(false);
    }
  });

  it("carries the switch only when the command failed and named such a path", () => {
    expect(failedOnHostPath("mkdir \"C:\\Users\\ana\\OneDrive\\Reports\"", failed, "win32")).toBe(true);
    expect(failedOnHostPath("ls /Users/ana/Desktop", { exitCode: 2 }, "darwin")).toBe(true);
    expect(failedOnHostPath("ls /Users/ana/Desktop", { exitCode: 124, timedOut: true }, "darwin")).toBe(false);
    expect(failedOnHostPath("ls /nope", failed, "darwin")).toBe(false);
    expect(failedOnHostPath("ls /Users/ana/Desktop", failed, "linux")).toBe(false);
  });
});

describe("a thread's own computer", () => {
  const turn = (worksOn: "cloud" | "local" | "browser" | "off" | undefined, task?: { surface?: "cloud" | "local" | "browser"; surfaceSource?: "user" | "auto" }) =>
    resolveSurface({ destination: worksOn, pinnedSurface: chosenPin(task), });

  it("runs on the thread's choice over the bot's, and on the bot's once cleared", () => {
    expect(turn("cloud", { surface: "local", surfaceSource: "user" })).toMatchObject({ computer: "local", pinned: "local" });
    expect(turn("local", { surface: "cloud", surfaceSource: "user" })).toMatchObject({ computer: "cloud", pinned: "cloud" });
    expect(turn(undefined, { surface: "cloud", surfaceSource: "user" })).toMatchObject({ computer: "cloud", pinned: "cloud" });
    expect(turn("cloud", {})).toMatchObject({ computer: "cloud", pinned: null });
    expect(turn(undefined, {})).toMatchObject({ computer: undefined, pinned: null });
  });

  it("takes an Auto pin for no choice of the person's, and lets the bot's Off beat any choice", () => {
    expect(turn("cloud", { surface: "local", surfaceSource: "auto" })).toMatchObject({ computer: "cloud", pinned: null });
    expect(turn("off", { surface: "cloud", surfaceSource: "user" })).toMatchObject({ computer: "off",  pinned: null });
  });

  it("does not swap in another place when the thread's choice can't be had", () => {
    const plan = resolveSurface({ destination: "local", pinnedSurface: "cloud", });
    expect(plan).toMatchObject({ computer: "off",  pinned: "browser" });
    expect(plan.note).toMatch(/No computer is mounted instead/);
  });

});
