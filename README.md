# Claude desktop mods

Two Claude Code mods for the Claude desktop app's Code tab. They act only when the desktop app is the surface drawing the session: in a terminal session, VS Code, `claude -p` or the Agent SDK they draw nothing and make no calls.

| Mod | What it does |
| --- | --- |
| `reprompt` | Adds a `[Research]` button and a `[Reprompt]` button above the prompt box. **Research** turns a few topics into a long, structured research prompt that tells Claude to research first and save a report to `research-report.md`. **Reprompt** rewrites your draft using the conversation, any image or document in it, and the research report if there is one. It can end with `Q:` / `A:` questions for you to answer, and a second press folds your answers into a detailed plan. Both buttons only fill the prompt box; nothing is sent. |
| `code-font` | Draws message text and headings in the app's code font. |

## Install

Replace `<owner>/<repo>` with this repository's GitHub path. The marketplace is named `desktop-mods`.

In a Claude Code session at the prompt:

```text
/plugin marketplace add <owner>/<repo>
/plugin install reprompt@desktop-mods
/plugin install code-font@desktop-mods
```

Or from a shell, with no session:

```bash
claude plugin marketplace add <owner>/<repo>
claude plugin install reprompt@desktop-mods --scope user
claude plugin install code-font@desktop-mods --scope user
```

In the desktop app, where `/plugin` may not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `<owner>/<repo>`, then **Add plugin**.

User scope makes the mods available in every session on that computer; a session that is already open needs `/reload-plugins`. This repository is public, so installing needs no GitHub account or credentials.

## Notes

- Built and tested for Claude Code 2.1.330. The mod API is early access and can change between releases. Mods need Claude Code 2.1.287 or later.
- The desktop app bundles its own copy of Claude Code, which can differ from your CLI's; check it with `/status` in a Code-tab session.
- Mods do not run in the desktop app's WSL sessions, or in SSH sessions with a locally installed mod.
- A mod runs with your permissions and is not sandboxed. Read what a mod does before installing it: `claude plugin validate <folder>` lists its hooks and calls.
- Each Research or Reprompt click makes one call to your session's current model, billed to your session. An attachment-aware Reprompt carries the whole conversation, so it uses more.
- Not yet confirmed in the real app: the buttons' look and click areas, the attachment path on real images, and the quality of the generated questions.
- Both mods have tests: `claude plugin test <folder>`.
