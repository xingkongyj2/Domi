---
name: ego-browser
description: Use Ego Lite for Domi browser automation. For requested public-page work, use the installed browser directly. Ask before installation or unapproved use of signed-in accounts.
---

# Ego Lite

Use this skill when the person calls `/ego-browser`, asks for Ego Lite, or a browser task would benefit from their signed-in session in an Ego Space. For an open request, call Domi’s `request_ego_browser` with the target `url` and a short `reason`, including when the person refers to a link from an earlier message. It opens Ego on the host and leaves the result tab for the person, even without a shell or desktop tool. For further CLI operations, check that the shell reaches the intended Mac or Windows desktop. For a remote or unsupported runtime, explain the limitation and use an available alternative if it fits the task.

## Locate Ego and ask before installation

1. Check whether `ego-browser` is available with `command -v ego-browser` on macOS (also check `~/.local/bin/ego-browser`) or `Get-Command ego-browser.exe -CommandType Application` on Windows. This lookup should only locate the executable.
2. If the executable is available, use it for the requested public-page work in a separate Space without another consent question. When the task needs a signed-in account, use it only within what the person authorized, and check the account before accessing private data.
3. If setup or installation is needed, use Domi's `request_ego_browser` tool to show the native consent card. If it is unavailable, ask through the conversation's question tool or in chat. Name the task and explain that Ego can access accounts signed in to the selected profile. Proceed only after the person explicitly agrees. The slash command and automatic tool approval do not supply this consent. If the person declines, use ordinary HTTP requests to read public information where possible.

## Set up after approval

- **macOS** — Run `sh` with the absolute path to `scripts/install-macos.sh` beside this skill. It opens an existing installation or installs and opens the official app from Ego's download server.
- **Windows** — Tell the person they may see a Windows prompt from the Ego installer and let them answer it. Run `scripts/install-windows.ps1` from the local PowerShell, with enough time for the installer and the system prompt. Use the full path to `ego-browser.exe` printed by the script when the shell's PATH has yet to refresh.

If the app needs first-run setup, let the person decide in Ego whether to import any browser data. Wait for them to finish, then find the command again. If the installer fails or the desktop's policies prevent it from running, report the reason and link to [Ego's download page](https://lite.ego.app/zh-cn/download).

## Run the task

Run `ego-browser skill` and follow the guide from the installed version within the scope of the person's request. If the installed command reports that `skill` is unknown, ask before running `ego-browser upgrade`, then read the guide again. Work in a separate Space. Use a personal tab only when the person has handed that tab to you. Use the existing conversation approvals for consequential actions, such as submitting a form that spends money or sends a message.
