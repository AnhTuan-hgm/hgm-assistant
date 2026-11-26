# HGM screen

Talking desk companion for the hub. Runs on this Mac only.

```bash
cd screen
npm install
npm run dev        # http://localhost:2222, open in Chrome
npm test           # parser, sentence splitter, markdown strip and brain wrapper
npm run smoke      # spawns the brain once and checks a known reply
```

Hold Space (or the mic button) to talk, release to send. The clip goes to Groq
Whisper (`whisper-large-v3`, English forced: auto-detect hears AnhTuan as Malay)
through `app/api/stt`; the key comes from Keychain `groq-api-key`, `GROQ_API_KEY`,
or the /watch skill's `~/.config/watch/.env`. Without a key the mic shows
"Speech error: no Groq key"; type in the box instead. Wispr Flow also works in
the box, it is a normal text field. "New chat" starts a fresh brain.
Talking over a reply stops the audio; if the brain is still writing, your words wait in the text box until it finishes.

While the server runs it also runs the daily loop on weekdays, Toronto time:
`/morning` 09:00, `/midday` every 30 minutes 09:30 to 16:30 (on the hour 10:00
to 16:00 a re-plan of the day by his Asana Priority ranking when his tasks
changed), `/eod` 17:00, each
as a turn in one chat titled "Daily" (`lib/loop.mjs`): made the first time a
slot is due, remembered in `~/.hgm-screen/chats/daily`, reused after that.
Deleting it makes a fresh one at the next slot. Chats you open yourself are
never used. `LOOP=off npm run dev` turns it off.

The AI Team look (AnhTuan, 2026-11-25, in place of the Sorbet orange of
2026-11-16): the colours and fonts of his AI Team app, Tailwind v4 zinc greys
and violet, light and dark. They sit on Untitled UI's variables
(`app/theme.css`, the HGM portal theme) in `app/globals.css`, so every page
changes at once: page zinc-50 #fafafa / zinc-950 #09090b, surfaces #fff /
#18181b, brand violet (600 for fills and focus, 800 for brand text), primary
buttons black #18181b with white on them (dark #f4f4f5 with #18181b), his own
message violet-100 with violet-900, counts cyan-700 with white. Plus Jakarta
Sans throughout, 14px/1.5 for the body, headings and big numbers at 600.
`<html class="dark-mode">` comes from his saved pick (`hgm-theme`),
else the Mac's light or dark. The wordmark's gem stays the brand yellow and its
word takes the text colour. The avatar is `public/avatar.jpg`, AnhTuan's photo,
kept out of git; without it the avatar shows "AT". Its ring shows the state:
red listening, gray thinking, violet speaking.

Figma-style places: the sidebar (in `app/layout.tsx`, on every page) holds New
chat, Recents, Starred groups and the other Groups; chats are listed in the main
area. `/recents` lists every chat, `/groups/<id>` one group's; neither starts a
brain. A group named with a leading emoji ("💎 Branding") shows that emoji as
its icon (`lib/emoji.mjs`), otherwise a folder. Group ⋯ menu: Star, Rename…,
Delete group (its chats stay, ungrouped). Chat ⋯ menu: Rename…, Move to group,
Delete. Renames happen in a dialog where the macOS emoji picker works. Drag a
chat row onto a group to move it; drag the sidebar's right edge to resize it.

Opening a chat shows its transcript and resumes the brain with `claude --resume`,
so it remembers the conversation; the address `/?chat=<id>` survives a refresh.
Chats are saved by the server after each reply in `~/.hgm-screen/chats/` (one
JSON file each, outside the repo because they hold email and task content;
`CHATS_DIR` overrides); groups in `~/.hgm-screen/groups.json`.

## Google Chat drafts

Ask the screen to drop a message in Google Chat and it drafts one: the brain
ends its reply with a `chat-send` block (`lib/proposal.mjs`), which is never
shown or spoken, and the page turns it into a card. The card's recipient comes
from Google, not from the brain (`lib/gchat.mjs` `describeSpace`); a space whose
other members can't be found keeps Send off. The text is editable. Only a tap on
Send posts it, through the Chat REST API with the sign-in the local google-chat
server saved, `messages.create` only, with the draft id as `requestId`, so a
double tap posts once. Each "@First Last" that is the full name of exactly one
member of the space goes out as a real mention (`<users/ID>`, `lib/mentions.mjs`);
the card lists who it will tag, and other names stay plain text. The brain has no send tool, and the google-chat server
runs with `send_message` and `create_reaction` disabled. `GCHAT_DRY_RUN=1` in
the environment fakes the post.

## Images, videos and documents

Drop files on the page, paste a screenshot (Cmd+V) or use the paperclip: PNG, JPEG, GIF or WebP images up to 20 MB, MP4,
MOV or WebM videos, and documents up to 50 MB: PDF, TXT, MD, CSV, TSV, JSON, Word (DOC, DOCX), RTF, ODT, Excel (XLSX) and
PowerPoint (PPTX). Word, RTF and ODT get a text twin from macOS textutil at upload, Excel and PowerPoint one from the Python
standard library (`lib/convert.mjs`); PDFs and text are read as they are. Not HTML, SVG, archives or apps. A Google Docs,
Sheets, Slides or Drive link in a message is read with the Drive connector (read only). They upload at once (`app/api/upload`) to `~/.hgm-screen/uploads`, outside the repo, and go with the
next message as ids; the brain is told their paths and opens them with Read (`lib/media.mjs`). A video, attached or as a
Loom, YouTube or Vimeo link in the message, is watched first (`lib/watch.mjs`): the /watch skill's script fetches it and
picks frames, then Groq Whisper writes an English transcript when there are no captions (key from
`~/.config/watch/.env`). The page shows "Watching the video…" meanwhile. Through hgmguidelines.com Cloudflare refuses
uploads over 100 MB, so paste a link to a long video instead.

## Desktop app and tabs

Open http://localhost:2222/tabs in Chrome and install it: the install icon at the right of the address bar, or ⋮ →
Cast, save and share → Install page as app. "HGM screen" then opens in its own window from the Dock, with a tab row in
the title bar: Home (sidebar, Recents, groups), one tab per open chat, "+" for a new one. Right-click a tab to pin it
(icon only, kept at the left) or close it. Each tab is the app in a frame (`components/tabs-shell.tsx`), so a chat in a
hidden tab finishes its reply and gets a dot; only the tab in front speaks. Open tabs are remembered per device. Spec:
`docs/superpowers/specs/2026-10-16-hgm-screen-tabs-design.md`.

## Calendar and Google Chat

Calendar (sidebar) shows Google's embeddable week view of `SCREEN_OWNER_EMAIL`'s calendar; the full Calendar app
refuses to be framed. Google Chat (sidebar, `app/gchat`) is the screen's own view over the Chat API with the sign-in
the Chat drafts use: spaces and DMs, the latest 50 messages with names, photos and images, and a reply box. What
AnhTuan types there goes out as him (`app/api/gchat/send`, JSON only, a requestId per message); the brain cannot use
it. In the desktop app each opens as its own tab. His messages sit on the right in blue, everyone else's on the left.

The Chat list is in sections like his Google Chat sidebar (Clients, Group Discussion, GM + AM + MA, ...), then Other
(spaces in no section, newest first) and Hidden. The screen keeps them itself in `~/.hgm-screen/gchat-sections.json`
(`lib/sections.mjs`, `app/api/gchat/sections`): Google's sections API needs a scope the sign-in lacks. "+" adds a
section; drag spaces and sections, or use their ⋯ menus. Nothing here changes Google Chat.

The reply box takes files too: drop them on the thread, paste, or use the paperclip; Send uploads each to the space
(Chat's media.upload, up to 200 MB) and posts them with the text, as him. The camera button adds a fresh Google Meet
link to the reply (Meet API `spaces.create`); nothing goes out until Send. Meet needs one consent of its own, scope
`meetings.space.created`, started on this Mac at `localhost:2222/api/meet/connect` (the button opens it when needed);
its refresh token stays in `~/.hgm-screen/meet-token.json` (`lib/meet.mjs`).

## Asana

Asana (sidebar, `app/asana`) lists AnhTuan's open tasks grouped Overdue, Today, Upcoming and No date (Toronto days),
and shows a task's notes, subtasks and comments. What he would open Asana for happens there at his tap: the round tick
marks a task or subtask done (tap again to undo until the list reloads), the date field moves or clears the due day,
the box under the comments posts one, and Add a task at the top creates one in My tasks. Nothing deletes; Open in Asana
is still there for the rest. Asana refuses to be framed, so it reads the
Asana API with his personal access token: `ASANA_TOKEN=…` in the hub's (or screen's) `.env.local`, read per request
(`lib/asana.mjs`), never logged. The brain and fix jobs may not read `.env` files (`SECRET_READS` in `lib/brain.mjs`).

## Remote access (hgmguidelines.com)

`https://hgmguidelines.com` and `https://hub.hgmguidelines.com` open this screen
from any device, through a Cloudflare Tunnel with Cloudflare Access in front.
`www` redirects to the apex. Only `anhtuan@hiddengem.media` gets in (one-time
code by email). The guard (`lib/guard.mjs`) checks the Access token itself as
well, so a wrong Access policy still gets 403 from the API. This Mac has to be
awake and running both the screen and the tunnel.

API routes answer a failed Google, Asana or voice call with 424, never 502:
Cloudflare replaces an origin's 502 with its own HTML page, so the screen lost
the error text (the Meet button, 2026-10-16).

What is set up (Cloudflare account Buianhtuan.26@gmail.com, set up 2026-10-14):

- DNS for hgmguidelines.com is on Cloudflare (nameservers changed at GoDaddy).
  Apex, `hub` and `www` are CNAMEs to the tunnel. The Figma Sites page that used
  to live on the apex is gone; `_figma_sites_verify` is kept in case it returns.
- Redirect rule "Redirect from WWW to root": `https://www.*` to the apex, 301.
- Caching > Browser Cache TTL is "Respect Existing Headers". Cloudflare's
  default (4 hours) overrides the dev server's `no-cache` on its scripts, which
  change in place, so a refresh ran an old copy of the page: hydration failed,
  no sidebar, chat looked gone (2026-10-14).
- Zero Trust Free, team `steep-cell-c5af`. Access app "HGM screen" covers the
  apex and `hub`, policy "Owner only" (Allow, that one email).
- Tunnel `hgm-screen`, config in `~/.cloudflared/config.yml`, binary in
  `~/.local/bin/cloudflared`. Apex and `hub` go to `http://127.0.0.1:2222`;
  anything else gets 404. Leave `httpHostHeader` unset: the guard identifies the
  public host by the Host header, so rewriting it turns every remote request
  into a 403.
- `screen/.env.local` (gitignored):

  ```
  SCREEN_PUBLIC_HOSTS=hgmguidelines.com,hub.hgmguidelines.com
  CF_ACCESS_TEAM=steep-cell-c5af.cloudflareaccess.com
  CF_ACCESS_AUD=<the Access app's AUD tag, Additional settings > AUD tag>
  SCREEN_OWNER_EMAIL=anhtuan@hiddengem.media
  ```

  Restart `npm run dev` after changing it. With any of the four missing, the
  public hosts get 403.

Each session: `npm run dev` here and `cloudflared tunnel run hgm-screen`. Or once,
`scripts/login-services.sh install` starts both at login (no sudo); `status` and
`uninstall` do what they say. Logs: `~/Library/Logs/hgm-screen.log` and `hgm-tunnel.log`.
