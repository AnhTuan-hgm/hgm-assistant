import { brainForChat, getBrain } from '@/lib/brain.mjs'
import { getChat } from '@/lib/chats.mjs'

/** The chat a card is on: the page's live one by `session`, or by `chat` id from My to-do (live if a page has it, else saved). */
export function cardChat(session: string | null | undefined, chatId: string | null | undefined) {
  return session ? getBrain(session)?.chat : chatId ? (brainForChat(chatId)?.chat ?? getChat(chatId)) : null
}
