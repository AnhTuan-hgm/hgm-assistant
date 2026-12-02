import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs, claudeEnv } from './brain.mjs'
import { channelNote } from './channel.mjs'
import { getChat, listChats } from './chats.mjs'
import { changedLine, keepOwn, linksNote } from './links.mjs'
import { pageFile, tree } from './notebooks.mjs'
import { takeNeeds } from './proposal.mjs'
import { reportsSince } from './reports.mjs'
import { review } from './review.mjs'
import { TZ, dataPath } from './settings.mjs'
import { sitesOf } from './sites.mjs'

/**
 * Refresh on an agent's screen (AnhTuan's Figma frame of 2026-12-02, Frame 24: Refresh at the right end of their tab row).
 * The page reads every tab again; this has the agent keep their own content current: one turn of theirs as a one-shot, as
 * lib/ideas.mjs runs Olivia (their model, the brain's read tools and tool guard, unspoken), handed their work since their
 * last refresh (their chats, reports, open PRs, websites and the Team channel) and what they keep now. It answers with
 * links and page blocks, which keepOwn (lib/links.mjs) applies as for any reply of theirs. When it ran and what changed
 * ("2 links, 3 pages" or "Nothing new"), or why it stopped, are kept per agent in ~/.hgm-screen/refresh.json as
 * { [agent]: { at, changed, error, from } }, `from` being where the next one looks back to.
 */
const file = () => process.env.REFRESH_FILE ?? dataPath('refresh.json')
const FIRST_MS = 7 * 24 * 3600_000 // a first refresh looks back a week
const STOP_MS = 10 * 60_000 // a stuck run must not hold the button forever

function readAll() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}
  } catch {
    return {}
  }
}

/** Temp file then rename, like lib/docs.mjs. */
function keep(agent, entry) {
  const all = readAll()
  all[agent] = entry
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

// The runs in flight, agent to since when, and how many, which lib/restart.mjs waits for and lib/agent-status.mjs shows on
// their face; on globalThis, so it survives Next dev hot reloads.
const g = globalThis
g.__hgmRefresh ??= { running: 0, agents: {} }

const toronto = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const when = (iso) => toronto.format(new Date(iso))
const cut = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}
const part = (title, lines) => (lines.length ? `[${title}]\n${lines.join('\n')}` : `[${title}]\nNone.`)

/** What their refresh turn is asked: their work since `from` (ISO; a week back for a first one) and what they keep now. */
export async function refreshPrompt(agent, from, now = Date.now()) {
  const a = agentOf(agent)
  const since = from ?? new Date(now - FIRST_MS).toISOString()
  const team = agent === 'leo' ? ['leo', 'luke', 'mike'] : [agent] // Leo looks after Luke's and Mike's work too
  const chats = listChats()
    .filter((c) => c.agent === agent && c.updatedAt > since)
    .slice(0, 12)
    .map((c) => {
      const turns = getChat(c.id)?.turns ?? []
      const asked = turns.findLast((t) => t.role === 'you')?.text ?? ''
      const said = turns.findLast((t) => t.role === 'assistant')?.text ?? ''
      return `- "${c.title}" (${when(c.updatedAt)}): asked "${cut(asked, 200)}"; you said: ${cut(said, 400)}`
    })
  const reports = reportsSince(since)
    .filter((r) => r.agent === agent)
    .slice(0, 15)
    .map((r) => `- ${when(r.at)}${r.asked ? `, on "${cut(r.asked, 120)}"` : ''}: ${cut(r.said, 400)}`)
  const prs = ((await review().catch(() => null))?.items ?? []).filter((p) => team.includes(p.dev)).map((p) => `- ${p.url} ${p.title} (opened ${when(p.createdAt)})`)
  const sites = (agent === 'leo' ? ['Luke', 'Mike'] : [a.name]).flatMap((d) => sitesOf(d))
  const siteLines = sites.map((s) => `- ${s.name}${s.domain ? ` (https://${s.domain})` : ''}: ${s.repos.join(', ')}${s.netlify.length ? `; Netlify ${s.netlify.join(', ')}` : ''}`)
  const { sections, pages } = tree()
  const notes = pages.flatMap((p) => {
    const s = sections.find((x) => x.id === p.section)
    return p.by === agent && s ? [`- ${s.name} › ${p.title}: ${pageFile(p.id)}`] : []
  })
  return [
    `This is your Refresh: AnhTuan tapped Refresh on your screen. Keep your own links and notes current with your work since ${when(since)}${from ? ', your last refresh' : ''}. Read what is below, and read further where it helps (a PR with gh pr view, a site, a file). Change nothing anywhere else, and make no card, handoff, draft, needs or replies block.`,
    part('Your chats since then, newest first', chats),
    part('Your reports since then, newest first', reports),
    part('Your open PRs', prs),
    part('Your websites', siteLines),
    linksNote(agent) || '[Your links, on your Links tab]\nNone yet.',
    part('Your own notes now: the pages you wrote in your notebook, each as Section › Title with its file', notes),
    channelNote(now),
    'What to keep:',
    '- Links: pages you or AnhTuan will open again (a live site or its preview, an admin page, a dashboard, a doc, a PR you work on), each once. Your Links tab keeps your last 20; one you have already, or that he took off, is skipped.',
    '- Notes: one page per topic you work on (a website, a job, a client), in sections you name, such as "Websites › Aranya-Stays": where it stands, what is live, what is open and who waits on what, the decisions made and where things are, each with its link. Write a page again, with the same Section › Title, only when what it says changed; a page you leave out stays as it is.',
    'Never a password, key or token, and nothing from a .env file.',
    'Answer with only the blocks you need, then one plain line saying what you kept, or "Nothing new":',
    '```links\nname | https://...\n```',
    '```page\nSection › Title\n<p>the page, as simple HTML: p, h2, h3, b, i, ul, ol, li, a, code, pre</p>\n```',
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Where an agent's refresh stands: the last one's time and what changed or why it stopped, and since when one runs. */
export function refreshState(agent) {
  const last = readAll()[agent]
  const since = g.__hgmRefresh.agents[agent] ?? ''
  return { at: last?.at ?? null, changed: last?.changed ?? '', error: last?.error ?? '', running: Boolean(since), since }
}

/** One run: their answer's blocks kept (lib/links.mjs keepOwn), then the line for the button. */
async function run(agent, since, bin) {
  const prev = readAll()[agent]
  let error = ''
  let changed = ''
  try {
    const prompt = await refreshPrompt(agent, prev?.from)
    const out = await new Promise((resolve, reject) => {
      const job = spawn(bin, askOnceArgs(agent, prompt), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
      let text = ''
      job.stdout.setEncoding('utf8').on('data', (d) => (text += d))
      job.stderr.setEncoding('utf8').on('data', (d) => console.error('[refresh]', String(d).trim()))
      const stop = setTimeout(() => job.kill(), STOP_MS)
      job.on('error', (err) => (clearTimeout(stop), reject(new Error(`Could not start: ${err.message}`))))
      job.on('exit', (code, signal) => {
        clearTimeout(stop)
        if (signal) reject(new Error('Took over 10 minutes, so it was stopped.'))
        else if (code) reject(new Error(`Stopped early (${code}).`))
        else resolve(text)
      })
    })
    const j = JSON.parse(out)
    if (j.is_error || typeof j.result !== 'string') throw new Error(cut(j.result, 200) || 'Gave no answer.')
    changed = changedLine(keepOwn(agent, takeNeeds(j.result)))
  } catch (err) {
    error = err instanceof SyntaxError ? 'Gave no answer.' : err.message
  }
  keep(agent, { at: since, changed, error, from: error ? prev?.from : since })
}

/** His tap: starts their refresh unless one runs already. Where it stands either way; null for no such agent. */
export function startRefresh(agent, { bin = CLAUDE_BIN } = {}) {
  if (!agentOf(agent)) return null
  const state = g.__hgmRefresh
  if (!state.agents[agent]) {
    const since = new Date().toISOString()
    state.agents[agent] = since
    state.running += 1
    run(agent, since, bin)
      .catch((err) => console.error('[refresh]', err))
      .finally(() => {
        delete state.agents[agent]
        state.running -= 1
      })
  }
  return refreshState(agent)
}
