import { HEADLESS_VERBS } from "./headless/args.ts";

export { HEADLESS_VERBS as HEADLESS_VERB_NAMES };

/** Where a command line goes: the Domi account (`account login|logout|status`, and `login --email` or `--relay`
 * as before) and the other classic commands to cli.ts, the headless verbs to headless/main.ts. */
export function routeCli(argv: readonly string[]): { headless: boolean; argv: string[] } {
  if (argv[0] === "account") return { headless: false, argv: ["login", "logout", "status"].includes(argv[1] ?? "") ? argv.slice(1) : ["--help"] };
  if (argv[0] === "login" && argv.some((arg) => /^--(?:email|relay)(?:=|$)/.test(arg))) return { headless: false, argv: [...argv] };
  return { headless: HEADLESS_VERBS.has((argv[0] === "help" ? argv[1] : argv[0]) ?? ""), argv: [...argv] };
}

export const HEADLESS_USAGE = `Drive a running workspace (scripts, CI, other agents):
  domi login [SERVER]                sign this terminal in once: Domi shows a card to allow it (logout, whoami, use NAME, servers)
  domi status                        every bot at a glance: working, waiting on you, paused, failed or idle, and its computer
  domi bots delete|pause|resume|stop (BOT… | --team T | --all)   act on bots; delete asks first (--yes, --dry-run)
  domi stop (BOT… | --team T | --all)   stop their work now, without pausing
  domi threads list|clear|delete BOT    a bot's conversations
  domi computers list|start|sleep       the bots' cloud computers
  domi doctor                        check the server answers and an engine is ready
  domi doctor --host                 check this Linux machine can run a server (exit 7 if not)
  domi doctor --data [--fix]         check (and safely repair) this computer's data folder (exit 8 if a problem is left)
  domi bots | channels | models      your bots, your rooms, the engines and their models
  domi run BOT "do this"             give a bot one job and wait until it and every teammate it asked are done
  domi send BOT "text"               send one message and return at once
  domi wait BOT                      wait on work already running
  domi messages BOT                  the latest messages of a conversation
  domi interrupt BOT [--tree]        press Stop (--tree: and every teammate on its job)
  domi export BOT --out DIR          write a job's transcripts, files and screens to DIR
  domi events [--job THREAD]         the server's live events as JSON lines
  domi team apply FILE               make the workspace match a team file (team export writes one)
  domi engine set claude --key-env ANTHROPIC_API_KEY   give it an engine without a screen
  domi connect URL --code CODE --out FILE              get a token for a workspace elsewhere
  domi token create NAME --out FILE [--expires 90d]    a token for CI that ends on its date (token list, token revoke ID)
  domi new-bot | new-channel | set-model | edit | mcp

  Server: --url URL (or DOMI_URL), --port N (or OMB_PORT), else the one you signed in to, else this computer's.
  Token: your domi login, or DOMI_TOKEN or --token-file FILE for scripts. --json prints one JSON document;
  progress goes to stderr (--quiet drops it). Exit: 0 done, 1 failed, 2 usage, 4 needs login, 5 not allowed,
  6 busy, 7 not found. domi help VERB for the details.`;

/** The usage text, its commands written the way this CLI was started (`npx domi …`). */
export function usage(prefix = "domi"): string {
  return USAGE.split("\n").map((line) => line.replace(/^(\s+)domi(?= )/, `$1${prefix}`)).join("\n");
}

export const USAGE = `domi (多米) — your team of AI bots, ready in a few steps

  domi                             set up once, then open your workspace
  domi setup [--data-dir DIR]
  domi start [the same options as serve]
  domi serve [--port 8799] [--data-dir DIR] [--label NAME]
                [--public-url https://host | --domain HOST | --tunnel | --jdxb [IP|URL]] [--lan] [--relay]
  domi pair  [--label NAME] [--phone [ios|android]] [--ttl 24h] [--public-url https://host]
  domi devices [revoke ID]
  domi --version
  domi account login [--email you@example.com] [--relay] | logout | status
  domi access list | add EMAIL [--chat-only] | remove EMAIL
  domi service install [the same way-in options as serve] [--port N] [--data-dir DIR] | uninstall
                    [--sentinel]   (the health scan below, every two minutes, instead of the server)
  domi sentinel [--data-dir DIR] [--out DIR] [--once] [--json]   (read-only health scan; see --help)
  domi config backups | restore NAME    (dated copies of the settings file; see --help)
  domi browser install [--with-deps] | status
  domi fleet init --domain HOST [--operator USER] | create NAME --admin EMAIL [--member EMAIL] [--brand FILE]
                    [--anthropic-key-file FILE] [--cap USD] [--license-key KEY] [--memory 1G]
                  | list | users NAME add|remove EMAIL [--chat-only] | suspend NAME | resume NAME
                  | delete NAME --yes [--keep-data] | upgrade   (all take --dry-run)
                  | agent [--socket PATH] [--group USER]   (root; installed by init --operator)

setup   choose AI access and optional phone access; keep existing bots and chats
start   same as domi: use your saved settings and open the workspace
serve   starts the server without prompts; in a terminal it prints a pairing
        code, the link to paste into the desktop app (＋ → Connect to a
        server) and a QR for a phone
pair    a new pairing code for the running server, with its link and QR
        (--phone: chat and approvals only; --ttl keeps it open up to 24h,
        still single use)
devices lists paired devices; "devices revoke ID" signs one out
account login signs this machine in to a Domi account (an emailed
        code) and reserves its public address for --tunnel; with --relay it
        reserves none, for serve --relay. account logout releases that
        address and signs out. account status: the running server, the
        address others reach it at, and whether that address answers as it
access  who may sign in with an emailed code at /pair: an address or
        @domain; --chat-only gives chat and approvals without settings.
        Takes effect at once, no restart.
service keep the server running across reboots: writes a systemd unit
        (Linux) or a launchd agent (macOS) for the same serve options and
        prints the commands that install it. Run from npx, it first
        installs a copy of this version next to your data for the service.
browser install: the bots' browser engine (agent-browser, pinned) into the
        data dir, and Chrome for Testing into the user's browser cache.
        --with-deps also installs
        the Linux libraries Chrome needs (run as root once). Then run
        browser install as the user running serve, from that user's home.
        status: what the current user and data directory have.
fleet   many client workspaces on one Linux server, each its own account,
        service, data folder, brand, sign-in list and keys at NAME.HOST
        behind the system Caddy. Plans are printed unless run as root;
        --dry-run always prints. Install the package permanently first.
        init --operator USER also installs the fleet agent, a root service
        on a Unix socket only USER may open, so the workspace running as
        USER manages the others from Settings → Installations.

Ways in (pick one; --lan can join any):
--public-url you already have HTTPS in front (cloudflared, Caddy, nginx):
             the link uses that address, after checking it reaches this
             server. http:// is accepted only for a private network address.
--lan        this network only, plain http: listens on this machine's
             private addresses and answers nobody on the open internet
--jdxb       serve over 节点小宝 (JDXB) private network: auto-detects this
             machine's 节点小宝 virtual IP, or pass an explicit virtual IP or
             HTTPS tunnel address (e.g. --jdxb 10.20.30.2 or --jdxb https://…)
--tunnel     serve at a public https://c-… address through a
             Cloudflare tunnel: no domain, no proxy, no open port. Run
             \`domi account login\` once on this machine first.
--domain     serve at https://HOST on your own domain: a pinned Caddy is
             downloaded once and run alongside the server, and gets the
             certificate itself. Point the domain's DNS at this machine and
             open ports 80 and 443.

--relay      phones only, and it can join any of the above except --tunnel:
             the Domi phone app pairs by QR through Domi Relay,
             end-to-end encrypted, with no address, open port or VPN. Run
             \`domi account login --relay\` once on this machine first. Not on a
             machine with a tunnel address: the relay stays off there.

--no-open   do not open a browser window
--no-pair   do not print a pairing code
--local     start locally this time, ignoring saved remote-access settings

${HEADLESS_USAGE}

Install once with \`npm install -g domi\`, then type \`domi\`.
Or run without a global install: \`npx domi\`. Node 24+ is required.
`;
