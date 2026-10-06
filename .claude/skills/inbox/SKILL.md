---
name: inbox
description: Unanswered email asks and draft replies. Use when AnhTuan asks what needs a reply, "check my inbox", or invokes /inbox. Drafts only, never sends.
---

1. Gmail `search_threads` with `to:me -from:me newer_than:3d` (also try
   `is:unread newer_than:3d`). Up to 15 threads.
2. For each thread, open it with `get_thread`. Drop it if the last message is
   mine, or if the ask is to a group alias anyone could answer.
3. Report what is left as a numbered list: who, when (Toronto time), the ask in
   my words, one line of context. Each item links to the thread.
4. Offer a draft for each. On yes, write it with `create_draft` as a reply on
   that thread. Keep the HiddenGem voice: sentence case, direct, short.

Never call `send_message`, `reply`, or `forward`. AnhTuan sends.
