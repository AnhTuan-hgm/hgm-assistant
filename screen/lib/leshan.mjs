import { createBrain, getBrain } from './brain.mjs'
import { listGroups } from './groups.mjs'

/**
 * Emma's daily Leshan draft (AnhTuan, 2026-11-04): weekdays at 09:10 the loop (lib/loop.mjs leshanTick) starts one turn of
 * hers in a new chat titled "Leshan update", in the AI group. She reads the last 3 days of Leshan's Cloudbeds work in Chat
 * and drafts one short update to him as a chat-send block. A draft is all it is: it lands on his To-do as a card with a
 * Send, and only his tap on Send posts it (app/api/chat-send). Nobody asked, so the reply shows unspoken, like any loop turn.
 * Off since 2026-12-01 (Leshan left the Cloudbeds template on 2026-11-18): it runs only while settings.json `leshanUpdate`
 * is true.
 */
export const LESHAN_TITLE = 'Leshan update'
export const LESHAN_ASK = [
  "Daily Leshan update, 9:10 AM: draft Leshan's Cloudbeds update.",
  "Find the Chat space with Leshan for the Cloudbeds work (the client spaces AnhTuan watches), read the last 3 days with mcp__google-chat__get_messages, and check the Cloudbeds template repo (hgmwebteam/Template---Cloudbeds) on GitHub only if the messages name it.",
  'Write one short update to Leshan: what moved on Cloudbeds, what waits on him or the team, and the next step. Use only what the messages and GitHub show; never say a booking, availability, checkout, payment or pricing change is done or live.',
  'A booking or money question goes into the update as a line for AnhTuan to take to Leshan, not as an answer.',
  'If nothing moved in 3 days, say so in one line and draft nothing.',
  'Otherwise end with the draft as a chat-send block for that space. Nothing is sent here: his tap on Send sends it.',
].join(' ')

/** Start today's draft: a new chat of Emma's in the AI group, one scheduled turn. */
export function startLeshan() {
  const ai = listGroups().find((g) => /\bai\b/i.test(g.name.replace(/_/g, ' ')))
  const brain = getBrain(createBrain(null, 'emma', ai?.id ?? '').session)
  brain.chat.title = LESHAN_TITLE
  brain.ask(LESHAN_ASK, { scheduled: true, why: 'daily loop' })
  return brain
}
