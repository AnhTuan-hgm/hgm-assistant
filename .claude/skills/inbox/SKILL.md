---
name: inbox
description: Unanswered email asks and draft replies. Use when AnhTuan asks what needs a reply, "check my inbox", or invokes /inbox. Drafts only, never sends.
---

1. Gmail `search_threads`, page size 30, query:
   `in:inbox newer_than:3d -from:me -category:promotions -category:updates -category:social -from:notifications@github.com -from:netlify.com -from:gohighlevel.com -from:namecheap.com -from:amazon.ca -from:noreply -from:no-reply`
   Automated mail is the bulk of this inbox (about 200 threads per 3 days on
   2026-10-06, nearly all bots), so keep the exclusions. Add a sender to the
   list when a new bot shows up.
2. For each remaining thread, open it with `get_thread`. Drop it if the last
   message is mine, or if the ask is to a group alias anyone could answer, or
   if it is a notification rather than a person asking something.
3. Report what is left as a numbered list: who, when (Toronto time), the ask in
   my words, one line of context. Each item links to the thread.
4. Offer a draft for each. On yes, write it with `create_draft` as a reply on
   that thread. Keep the HiddenGem voice: sentence case, direct, short.

Never call `send_message`, `reply`, or `forward`. AnhTuan sends.
