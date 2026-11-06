# Connectors

State as verified on 2026-10-06. Re-verify before relying on a row older than
a few weeks. When a connector errors, report the error text and say what is
missing; never fall back to memory silently.

## Working

| Connector | Verified by | Notes |
| --- | --- | --- |
| Asana | `get_me` returned user and workspace | Read freely. Write only on explicit yes. |
| Google Calendar | `list_calendars` returned 11 team calendars | All America/Toronto. |
| Gmail | tools present, untested this session | Create drafts only. Never `send_message`. |
| Google Drive | tools present, untested this session | Client Master Brand and Overview docs live here. |
| Wispr Flow | `get_account_info` returned AnhTuan Bui | Meeting transcripts and scratchpad notes. Timestamps are UTC; convert to Toronto. |
| Supabase | tools present | HGM Portal data in project `iymhjrmmgwrxdggcvmjn`. Read only. |
| Netlify | tools present | Deploy status for client sites. Reader tools only. |
| Notion | `notion-list-recent-pages` returned nothing on 2026-10-06 | Unused. Not wired into any skill. |
| Canva, Figma, Higgsfield, Lead Connector | tools present | Design and marketing tooling; not daily ops. |
| ElevenLabs (TTS) | key in Keychain `elevenlabs-api-key`, `GET /v1/user/subscription` ok 2026-10-06 | Creator plan, credits back: 223,075 of 497,843 used, renews Nov 17 (AnhTuan, 2026-11-03). Model `eleven_flash_v2_5`. Each AI agent's own voice first in the screen (`voiceFor`), Sophia's too since 2026-11-06; a chat with no agent and `scripts/speak.sh` use Sarah after Voicebox. |
| Voicebox (local TTS app) | `voicebox-server` on `127.0.0.1:17493` only while the app is open; 0.5.0, FastAPI `/openapi.json` read 2026-10-30 | Profile "Alex": the terminal's and a chat with no agent's first voice, every agent's when ElevenLabs fails (AnhTuan, 2026-11-03; Sophia's too since 2026-11-06); `GET /profiles`, `POST /generate/stream` with the profile's `preset_engine` or `default_engine`. |
| Google Chat (local `google-chat`, user scope) | `tools/list` returned list_spaces, get_messages, search_messages 2026-10-14; the screen's brain also may use download_chat_attachment (2026-10-15); the screen's Chat view (/gchat) reads spaces and messages and sends what AnhTuan types himself, with files he attaches, through the same saved sign-in (2026-10-16); its Meet button makes Meet links with a separate one-time consent (`meetings.space.created`, token in `~/.hgm-screen/meet-token.json`) | Pooja's `workspace-mcp` over stdio, replaces Google's hosted Chat MCP which errored `Chat MCP access is not enabled`. OAuth login cached in `~/.google_workspace_mcp/credentials`, shared with Claude Desktop. Started with `--disabled-tools send_message create_reaction` (2026-10-14), so sessions can only read. The screen's Send button posts drafts through the Chat REST API with the same saved sign-in (`screen/lib/gchat.mjs`). The claude.ai Google Chat connector stays off. |
| GitHub (`gh`) | logged in as `AnhTuan-hgm`, member of `hgmwebteam` | `AnhTuanBui-design` repos reachable. `hiddengem-webteam/Clone-Website` is not. |

## Broken

| Connector | Error | Fix |
| --- | --- | --- |
| figma-local | `ECONNREFUSED` | Figma desktop app not running or local MCP off. |

## Needs sign-in (claude.ai connector settings)

Airtable, Fireflies, Google Docs, Google Sheets, Google Slides, QuickBooks,
Meta, Stripe, Vercel, Zapier, n8n, WordPress.com, Slack, Linear, HubSpot,
Klaviyo, Ahrefs, Amplitude, Similarweb, Supermetrics.
