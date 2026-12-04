# opencode-antigravity

Use Google Antigravity in [OpenCode](https://opencode.ai) as a thin client. The Antigravity CLI (`agy acp`) stays the agent: it owns its sign-in, system prompt, tools, agent loop and conversation history. OpenCode is the frontend: it sends your prompts and shows what Antigravity does.

It is the OpenCode counterpart of [pi-antigravity-thin-client](https://github.com/patlux/pi-antigravity-thin-client) for Pi, and follows the same rules.

> [!WARNING]
> Not made, endorsed or supported by Google. It is built to stay within Google's [Antigravity Additional Terms](https://antigravity.google/terms/) and [FAQ](https://antigravity.google/docs/faq) as updated on 1 December 2026, but Google decides how its terms apply and can change them. Use at your own risk.

## Staying within the terms

The 1 December 2026 terms forbid using Antigravity credentials outside the official runtime and "repurposing the Antigravity harness to act as a raw model proxy for an external agent loop". They permit "running the unmodified Antigravity harness through its supported interfaces, such as wrapping it with a third-party UI (e.g., via agent client protocol)".

| Rule | What the plugin does |
| --- | --- |
| Unmodified `agy acp`, Antigravity's own sign-in | Starts the installed `agy acp`. Never reads, stores or forwards OAuth tokens. |
| Antigravity owns the system prompt | Sends no OpenCode system prompt, agent instructions, `AGENTS.md`, skills or MCP servers (the `context` hook empties them, and the model ignores everything but the new prompt). |
| Antigravity owns the tools and the loop | Offers none of OpenCode's tools. Antigravity's tool calls appear in OpenCode as provider-executed tool parts, which OpenCode shows but never runs. |
| Antigravity owns the history | Sends only the new user prompt. Continuing a session reopens the Antigravity conversation with ACP `session/resume`, which does not replay history. A session with history Antigravity never saw (another model earlier, a fork, a lost conversation) is refused rather than replayed. |
| Not a raw inference backend | Titles, compaction summaries and `session.generate` never reach Antigravity: titles come from Antigravity's own title or your first line, and compaction only writes a local marker. Requests without a new user prompt are refused, and OpenCode's automatic retries are off for this provider. |

The rules live in `src/policy.ts` and the hooks in `src/index.ts`. `test/bridge.test.ts` checks them against a scripted stand-in for `agy`.

If you want an external agent loop (OpenCode's own tools) on Gemini, Google points to a Gemini API key from Google AI Studio instead.

## Requirements

- OpenCode 2.4 or newer
- [Antigravity CLI](https://antigravity.google) (`agy`) 1.5.10 or newer, signed in (`agy` once interactively, or `agy acp --login`)

The plugin finds `agy` on `PATH`, in `~/.local/bin` and in `~/.gemini/antigravity-cli/bin`. OpenCode's background service can run with a shorter `PATH`; if `agy` lives elsewhere, set the `agyBin` option or `OPENCODE_AGY_BIN`.

## Install

Add the plugin directory to `plugins` in `~/.config/opencode/opencode.jsonc` (or a project's `.opencode/opencode.jsonc`):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/path/to/opencode-antigravity"],
}
```

OpenCode reloads plugins when the config changes. The `antigravity` provider then lists the models your account has (from `agy models`), with Antigravity's thinking levels as variants:

```sh
opencode models | grep antigravity
opencode run -m antigravity/claude-sonnet-5-5#low "Explain this repo"
```

## Use

1. Start a new session and pick an `antigravity/…` model before the first message.
2. Send prompts as usual. Antigravity works in the session's directory.
3. Switching between Antigravity models (or levels) inside a session is fine: it changes the model of the same Antigravity conversation. Switching to a non-Antigravity model and back is refused, because Antigravity would miss what the other model did.

Each OpenCode session maps to one Antigravity conversation, so the conversation also shows up in `agy`'s own history. Deleting the OpenCode session forgets the mapping but leaves Antigravity's conversation alone.

### Approvals and questions

When Antigravity asks for approval (edits and commands in its default mode), the plugin asks OpenCode's permission system with the action `antigravity` and the resource `<kind>:<subject>`, for example `edit:/repo/src/app.ts` or `execute:npm test`. OpenCode allows every action by default, so add rules to be asked:

```jsonc
{
  "permissions": [
    { "action": "antigravity", "resource": "*", "effect": "ask" },
    { "action": "antigravity", "resource": "read:*", "effect": "allow" },
  ],
}
```

"Always allow" saves `<kind>:*` for the session. When Antigravity asks a multiple-choice question, it appears as an OpenCode form.

### Options

```jsonc
{
  "plugins": [
    {
      "package": "/path/to/opencode-antigravity",
      "options": {
        "agyBin": "~/.local/bin/agy",   // explicit agy path (must exist)
        "agyArgs": ["--sandbox"],        // extra flags for agy acp
        "mode": "accept-edits",          // Antigravity mode for new conversations: default, accept-edits, auto, plan
        "idleReleaseMinutes": 30,        // stop an idle agy acp after N minutes (0 = keep running, the default)
      },
    },
  ],
}
```

`OPENCODE_AGY_DEBUG=1` prints the plugin's diagnostics to the OpenCode server's stderr.

## Limitations

- Work Antigravity does on its own between your prompts (finished background tasks, timers, subagent reports) is not shown yet. The next prompt continues the same conversation, so nothing is lost on Antigravity's side.
- Messages typed while a turn runs are delivered as the next turn, not as live steering.
- Forked OpenCode sessions can't continue in Antigravity (the plugin never replays history); start a new session.
- OpenCode's context meter shows Antigravity's reported context fill. Antigravity compacts on its own; OpenCode's `/compact` only trims OpenCode's local view.
- When the weekly quota is used up, the turn fails with "Antigravity quota exhausted". `agy usage` shows what is left per model family.

## How it works

- `src/index.ts` registers the `antigravity` provider (package `aisdk:file://…/src/sdk.ts`), supplies the model through OpenCode's `aisdk` hook, and adds the thin-client session hooks.
- `src/model.ts` is an AI SDK v3 language model. It takes the new user prompt, runs one Antigravity turn and maps ACP `session/update` events to text, reasoning and provider-executed tool parts.
- `src/bridge.ts` keeps one `agy acp` process, maps OpenCode sessions to Antigravity conversations (`session/new`, `session/resume`, `session/set_config_option` for model and thinking level), and routes permission requests and questions to OpenCode.
- `src/acp.ts` is a small JSON-RPC client for `agy acp` over stdio.

## Development

```sh
bun install
bun test          # runs against test/mock-agy, uses no Antigravity quota
bun run typecheck
```

## License

MIT
