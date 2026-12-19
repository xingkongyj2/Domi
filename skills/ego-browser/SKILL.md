---
name: ego-browser
description: Use Ego Lite for browser tasks that need an existing sign-in or a separate browser Space. Ask the user before using it or installing it.
---

# Ego Lite

Use this skill when the person calls `/ego-browser`, asks for Ego Lite, or a browser task would benefit from their signed-in session in an Ego Space. Ego runs on the same computer as its command. Check that your shell reaches the intended Mac or Windows desktop before offering to install or use it. For a remote or unsupported runtime, explain the limitation and use an available alternative if it fits the task.

## Ask before using Ego

1. Check whether `ego-browser` is available with `command -v ego-browser` on macOS (also check `~/.local/bin/ego-browser`) or `Get-Command ego-browser.exe -CommandType Application` on Windows. This lookup should only locate the executable.
2. Use the conversation's question tool to ask the person in their language. For an available browser, ask whether to use Ego Lite for this task. If the command is missing, ask whether to set up Ego Lite if needed and then use it for the task. Name the task and tell the person that Ego can access accounts signed in to the selected profile. For a setup-only request, ask for permission to set up the browser. If there is no question tool, ask in chat and wait for a reply.
3. Proceed only after the person explicitly agrees. Ask again for a new task. The slash command and automatic tool approval do not supply this consent. If the person declines, skip Ego for this task.

## Set up after approval

- **macOS** — Run `sh` with the absolute path to `scripts/install-macos.sh` beside this skill. It opens an existing installation or installs and opens the official app from Ego's download server.
- **Windows** — Tell the person they may see a Windows prompt from the Ego installer and let them answer it. Run `scripts/install-windows.ps1` from the local PowerShell, with enough time for the installer and the system prompt. Use the full path to `ego-browser.exe` printed by the script when the shell's PATH has yet to refresh.

If the app needs first-run setup, let the person decide in Ego whether to import any browser data. Wait for them to finish, then find the command again. If the installer fails or the desktop's policies prevent it from running, report the reason and link to [Ego's download page](https://lite.ego.app/zh-cn/download).

## Run the task

Run `ego-browser skill` and follow the guide from the installed version within the scope of the person's request. If the installed command reports that `skill` is unknown, ask before running `ego-browser upgrade`, then read the guide again. Work in a separate Space. Use a personal tab only when the person has handed that tab to you. Use the existing conversation approvals for consequential actions, such as submitting a form that spends money or sends a message.
