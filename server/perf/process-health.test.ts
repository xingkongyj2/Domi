import { describe, expect, it } from "vitest";
import type { ProcessLimits } from "../process-limits.ts";
import { classifyProcesses, type ProcessRow } from "./process-buckets.ts";
import { perfHealth, perfLines, PERF_HEALTH_MAX_BYTES, type PerfSources } from "./perf-report.ts";
import { createProcessHealth, processHealthLines, tally, trimmedProcessHealth, type ProcessHealth } from "./process-health.ts";
import { linuxProcessList, MAX_SAMPLED_PROCESSES } from "./process-sampler.ts";
import { createTurnTimings } from "./turn-timings.ts";

const MB = 1024 * 1024;
const SECRETS = [
  "sk-ant-api03-PRIVATEPRIVATEPRIVATE1234567890", "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", "hunter2-password", "ada@example.test",
  "/Users/ada/Projects/acme-merger/plan.md", "acme-merger", "https://intranet.acme.test/q?token=abc", "intranet.acme.test",
  "Summarize the merger plan", "acme-internal", "Tallyspoon", "OMB_SECRET_VALUE_42", "lookup_customer", "Ada's Claude",
];
const leaks = (text: string) => SECRETS.filter((secret) => text.toLowerCase().includes(secret.toLowerCase()));

const SERVER = 14;
const row = (pid: number, ppid: number, name: string, threads = 7, state = "S"): ProcessRow => ({ pid, ppid, name, cpuMs: 1, rssBytes: MB, start: `s${pid}`, threads, state });
/** A container: tini, the launcher, the server; two engines with their tool servers and a command; a browser; orphans. */
const rows = (): ProcessRow[] => [
  row(1, 0, "tini", 1), row(7, 1, "node"), row(SERVER, 7, "node", 11),
  row(100, SERVER, "claude", 12), row(101, 100, "node"), row(102, 100, "node"), row(103, 100, "sh", 1), row(104, 103, "git", 1),
  row(200, SERVER, "node", 9), row(201, 200, "uvx", 3),
  row(300, SERVER, "external-tool", 12), row(301, 300, "chromium", 35), row(302, 301, "chromium", 18),
  row(400, 1, "sleep", 1, "Z"), row(401, 1, "chromium", 1, "Z"),
];
const limits = (over: Partial<ProcessLimits> = {}): ProcessLimits => ({ pidsMax: 512, pidsCurrent: 126, nproc: "unlimited", shmBytes: 64 * MB, pid1: "init", reaper: "yes", ...over });
const quiet = { running: 0, queued: 0, longestWaitMs: 0, most: null, queuedEver: 0, starvedEver: 0 };
const none = { limit: null, spawnFailed: { EAGAIN: 0, EMFILE: 0, ENFILE: 0, ENOMEM: 0, ENOENT: 0, other: 0 }, forceKilled: 0, lateReaped: 0 };

describe("the process-room record", () => {

  it("is unknown, never zero, where the system has no such files: macOS's process list, Windows with none at all", () => {
    const mac = createProcessHealth({ platform: "darwin", turns: () => quiet, counts: () => none, memoryLimitBytes: () => { throw new Error("not read off Linux"); } });
    expect(mac.report()).toMatchObject({ pid1: "unknown", reaper: "unknown", limits: { pids: "unknown", memMB: "unknown", nproc: "unknown", shmMB: "unknown", gate: "none" }, now: "unknown", peak: "unknown", kernelPeak: { pids: "unknown", memMB: "unknown" } });
    // ps gives macOS no thread counts or states: the processes are counted, the rest stays unknown.
    const plain = [{ pid: 5, ppid: 1, name: "node", cpuMs: 1, rssBytes: MB, start: "ps:5" }, { pid: 6, ppid: 5, name: "claude", cpuMs: 1, rssBytes: MB, start: "ps:6" }];
    mac.sample(plain, classifyProcesses(plain, 5, true));
    expect(mac.report().now).toEqual({ procs: 2, threads: "unknown", zombies: "unknown", fds: "unknown", pidsUsed: "unknown", engines: { claudeAgent: 1 }, browser: 0, mcp: 0, shell: 0, other: 0 });
    const windows = createProcessHealth({ platform: "win32", turns: () => quiet, counts: () => none });
    expect(windows.report()).toMatchObject({ pid1: "unknown", limits: { pids: "unknown", memMB: "unknown" }, now: "unknown", peak: "unknown", turns: { running: 0, queued: 0, most: "none" } });
    expect(processHealthLines(windows.report()).join("\n")).toContain("Now: unknown (no process list on this system)");
  });

  it("says once when the server nears its limit, and once when zombies pile up, naming where to read on", () => {
    const said: Array<[string, string]> = [];
    const health = createProcessHealth({ platform: "linux", limits: () => limits({ pidsCurrent: 420, pid1: "node", reaper: "no" }), memoryLimitBytes: () => null, fds: () => 30,
      turns: () => quiet, counts: () => none, warn: (kind, line) => said.push([kind, line]) });
    const zombies = [row(1, 0, "node"), ...Array.from({ length: 25 }, (_, index) => row(500 + index, 1, "sleep", 1, "Z"))];
    for (let sample = 0; sample < 3; sample++) health.sample(zombies, classifyProcesses(zombies, 1, true));
    expect(said.map(([kind]) => kind)).toEqual(["processes:near", "processes:zombies"]);
    expect(said[0]![1]).toBe('this server runs 420 processes and threads of the 512 its container allows (25 of them zombies). Past the limit nothing new can start; turns wait for room before that. See docs/self-hosting.md, "Running on a container platform".');
    expect(said[1]![1]).toContain("25 exited processes are waiting to be collected and nothing collects them");
    expect(health.startLine()).toBe("processes: process 1 is this app, with no init; limits: processes and threads 512, memory none, ulimit -u unlimited, /dev/shm 64 MB");
    const calm = createProcessHealth({ platform: "linux", limits: () => limits({ pidsCurrent: 100 }), memoryLimitBytes: () => null, fds: () => 30, turns: () => quiet, counts: () => none,
      warn: () => { throw new Error("nothing to say"); } });
    calm.sample(rows(), classifyProcesses(rows(), SERVER, true));
    // Memory: once past 80% of the container's limit, and never where no limit is set.
    const memory: Array<[string, string]> = [];
    let used = 3_000 * 1024 * 1024;
    const tight = createProcessHealth({ platform: "linux", limits: () => limits({ pidsCurrent: 100 }), memoryLimitBytes: () => 4096 * 1024 * 1024, memoryUsedBytes: () => used,
      fds: () => 30, turns: () => quiet, counts: () => none, warn: (kind, line) => memory.push([kind, line]) });
    tight.sample(rows(), classifyProcesses(rows(), SERVER, true));
    expect(memory).toEqual([]);
    used = 3_500 * 1024 * 1024;
    for (let sample = 0; sample < 3; sample++) tight.sample(rows(), classifyProcesses(rows(), SERVER, true));
    expect(memory).toEqual([["processes:memory", 'this server uses 3500 MB of the 4096 MB its container allows. Past the limit the kernel stops an engine; turns wait for room before that. See docs/self-hosting.md, "Running on a container platform".']]);
  });

  it("carries numbers and fixed words only: no executable's name, path, argument, bot or engine name a person chose", () => {
    const named: ProcessRow[] = [
      row(SERVER, 1, "node"),
      row(100, SERVER, "/users/ada/projects/acme-merger/bin/sk-ant-api03-privateprivateprivate1234567890"),
      row(101, 100, "https://intranet.acme.test/q?token=abc"), row(102, 100, "tallyspoon"), row(103, SERVER, "lookup_customer"),
      row(104, 1, "summarize the merger plan", 1, "Z"), row(105, SERVER, "ada@example.test"),
    ];
    // An engine kind that is no fixed word (a custom engine named by a person) reads as "unknown".
    const engines = new Map([[100, "Tallyspoon"], [103, "acme-internal"], [105, "hunter2-password"]]);
    const health = createProcessHealth({ platform: "linux", limits: () => limits(), memoryLimitBytes: () => 2048 * MB, memoryUsedBytes: () => null, peaks: () => ({ pids: 90, memoryBytes: null }), fds: () => 12, turns: () => quiet, counts: () => none });
    health.sample(named, classifyProcesses(named, SERVER, true, engines));
    const report = health.report();
    expect(report.now).toMatchObject({ engines: { unknown: 3 } });
    const sources: PerfSources = { hour: createTurnTimings({}).window(), day: createTurnTimings({}).day(), live: [], limits: null, process: null, processes: report };
    const texts = [JSON.stringify(report), JSON.stringify(perfHealth(sources)), perfLines(sources, [], "Latest turns:").join("\n"), processHealthLines(report).join("\n"), health.startLine()];
    for (const text of texts) expect(leaks(text)).toEqual([]);
    // Every string in the record is one of these words, or an engine kind from the server's own list.
    const strings: string[] = [];
    JSON.stringify(report, (_key, value) => { if (typeof value === "string") strings.push(value); if (value && typeof value === "object" && !Array.isArray(value)) strings.push(...Object.keys(value)); return value; });
    const fixed = new Set(["init", "node", "other", "unknown", "yes", "no", "max", "none", "unlimited", "pid1", "reaper", "serverIsPid1", "limits", "pids", "memMB", "nproc", "shmMB", "gate", "now", "peak", "kernelPeak",
      "procs", "threads", "zombies", "fds", "pidsUsed", "engines", "browser", "mcp", "shell", "turns", "running", "queued", "longestWaitS", "most", "since", "starved", "spawnFailed",
      "EAGAIN", "EMFILE", "ENFILE", "ENOMEM", "ENOENT", "forceKilled", "lateReaped"]);
    expect(strings.filter((word) => !fixed.has(word))).toEqual([]);
  });

  it("reads at most a fixed number of processes for a sample", () => {
    const names = Array.from({ length: MAX_SAMPLED_PROCESSES + 500 }, (_, index) => String(index + 1));
    let reads = 0;
    const list = linuxProcessList((path) => { if (/^\/proc\/\d+\/stat$/.test(path)) { reads += 1; return `${path.split("/")[2]} (node) S 1 1 1 0 -1 0 0 0 0 0 1 1 0 0 20 0 7 0 5 0 10 0`; } return null; }, () => names);
    expect(list.rows).toHaveLength(MAX_SAMPLED_PROCESSES);
    expect(reads).toBe(MAX_SAMPLED_PROCESSES);
  });

  it("tallies a row outside every bucket as other, and nothing as the server's own", () => {
    const list = rows();
    expect(tally(list, new Map([[SERVER, "server"]]), 1, 2)).toMatchObject({ procs: 15, other: 14, browser: 0, mcp: 0, shell: 0, engines: {} });
  });
});
