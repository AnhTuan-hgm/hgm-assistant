import { CALL_READS } from './call-policy.mjs'
import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CLAUDE_BIN, HUB_ROOT, claudeEnv } from './brain.mjs'
import { uploadDir } from './media.mjs'
import { MONEY_LINE, MONEY_PATH, gh } from './push.mjs'

/**
 * Run step cards (AnhTuan's Loom, 2026-10-30, 9:30 PM; his yes at 2:47 PM): so he is not sent to GitHub or Netlify for a
 * live step, an agent puts the exact step on a card (lib/proposal.mjs STEPS), and his tap on Run carries it out once,
 * here on the server, and the card shows what came back (app/api/run-step). Four steps and nothing else: trigger a
 * Netlify deploy, set a Netlify env value, create a hgmwebteam GitHub repo with a README, run one SQL statement on a
 * named Supabase project. Never a delete or a drop, never unasked (only his tap runs one), and like Push live (lib/
 * push.mjs) never one that names a booking or money flow, which goes to Leshan.
 *
 * GitHub goes through gh, signed in on this Mac, and the deploy through the Netlify CLI, which needs `netlify login` once
 * (not checked when this was written, 2026-10-30): the connector has no build trigger. The env value and the SQL
 * go through the claude.ai connectors, so a one-shot claude makes that one call, and a hook (scripts/tool-guard.mjs,
 * toolRefusal) lets through only the call the card shows, once.
 */
export const NETLIFY_ENV_TOOL = 'mcp__claude_ai_Netlify__netlify-project-services-updater'
export const SQL_TOOL = 'mcp__claude_ai_Supabase__execute_sql'
export const RSVP_TOOL = 'mcp__claude_ai_Google_Calendar__respond_to_event'
// Noah's and Lucy's one shell command, in their own chat (lib/brain.mjs FIGMA_EDIT). Their Bash would also get every Bash
// rule in his user settings (git apply, git pull, launchctl) in the live checkout, so the guard lets through this exact
// shape and nothing else: two arguments, no second command, no $( ), no redirect. The script sends only to figma.com.
const ARG = /("[^"$`\\]+"|'[^']+'|[^\s"'$`\\;&|<>()]+)/.source
export const FIGMA_IMPORT = new RegExp(`^node screen/scripts/figma-import\\.mjs ${ARG} ${ARG}$`)
// Every agent's one read of a PR (Olivia's daily review, 2026-11-02: at 3:01 PM Lucas could not read stay-on-30a #9, guessed,
// and sent AnhTuan to the page; it was merged at 3:04 against its own "Do not merge yet"). One PR by full URL in the two
// owners, --json and field names only: no --web, --jq, --template or other flag, no second command, $( ), pipe or redirect.
export const PR_VIEW = /^gh pr view https:\/\/github\.com\/(AnhTuan-hgm|hgmwebteam)\/[\w.-]+\/pull\/\d+ --json [A-Za-z]+(,[A-Za-z]+)*$/
const STEP_TOOLS = { 'netlify-env': NETLIFY_ENV_TOOL, 'supabase-sql': SQL_TOOL }
const DESTROY = /\b(drop|delete|truncate)\b/i

/** Why this step may not run from the screen, or ''. */
export function stepRefusal(step) {
  // a site id or project ref is opaque and could spell a word by chance; a repo name is read like a path
  const text = [step.step === 'github-repo' && step.target, step.key, step.value].filter(Boolean).join('\n')
  const money = text.match(MONEY_LINE) ?? text.match(MONEY_PATH)
  if (money) return `It names a booking or money flow ("${money[0]}"), so it goes to Leshan, not run from here.`
  if (step.step === 'supabase-sql' && DESTROY.test(step.value)) return 'It deletes or drops something, which a Run step never does.'
  if (step.step === 'supabase-sql' && sql(step.value).includes(';')) return 'It is more than one SQL statement; a Run step runs one.'
  return ''
}

// The brain's own SQL (lib/brain.mjs ALLOWED_TOOLS): one statement that starts as a read and names no write.
// ponytail: words, not a parser. A function with side effects not in SIDE_EFFECTS gets through; a read-only database
// role for the connector is the upgrade.
const READ = /^\s*(select|with|explain|show|values|table)\b/i
const WRITE = /\b(insert|update|delete|merge|into|drop|alter|create|truncate|grant|revoke|copy|vacuum|lock)\b/i
const SIDE_EFFECTS = /\b(pg_terminate_backend|pg_cancel_backend|pg_reload_conf|pg_read_\w+|pg_ls_\w+|pg_stat_file|pg_file_\w+|lo_\w+|dblink\w*|set_config|nextval|setval|pg_advisory\w*|pg_notify|http\w*)\s*\(/i
const sql = (q) => String(q ?? '').trim().replace(/;\s*$/, '').trim()

/** Why the brain may not run this SQL, or '': it runs SELECT only. */
export function readOnlySql(query) {
  const q = sql(query)
  return READ.test(q) && !q.includes(';') && !WRITE.test(q) && !SIDE_EFFECTS.test(q)
    ? ''
    : 'From the screen, SQL is SELECT only: one read statement, no write. A change goes on a run-step card for AnhTuan.'
}

// The connector's selectSchema, and its params, may come as an object or as JSON text (Lucas's netlify-env card, Run at
// 11:23 AM on 2026-12-04, came back "Not run"); text that does not parse, or is not an object, is no object at all.
const obj = (v) => {
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v)
    } catch {
      return null
    }
  }
  return v && typeof v === 'object' && !Array.isArray(v) ? v : null
}

/** The fields of the step's own call that this input differs in, by name only, never a value; [] when it is the step. */
function callDiff(step, input) {
  if (step.step === 'supabase-sql')
    return [input.project_id !== step.target && 'project_id', sql(input.query) !== sql(step.value) && 'query'].filter(Boolean)
  const s = obj(input.selectSchema) ?? {}
  const p = obj(s.params) ?? {}
  return [
    s.operation !== 'manage-env-vars' && 'operation',
    p.siteId !== step.target && 'siteId',
    p.envVarKey !== step.key && 'envVarKey',
    p.envVarValue !== step.value && 'envVarValue',
    p.upsertEnvVar !== true && 'upsertEnvVar',
    !!p.deleteEnvVar && 'deleteEnvVar',
    !!p.getAllEnvVars && 'getAllEnvVars',
  ].filter(Boolean)
}

/** Why this call is not the step on the card, by name only (its tool or its fields), or '' when it is exactly the step. */
function notTheStep(step, name, input) {
  const unused = 'The step is still unused: make its call now, with the input exactly as given.'
  if (name !== STEP_TOOLS[step.step]) return `Refused ${name}: it is not this step's tool. ${unused}`
  const fields = callDiff(step, input)
  return fields.length ? `Refused: this call differs from the step on the card in ${fields.join(', ')}. ${unused}` : ''
}

// Felix's browser in his own chats (lib/brain.mjs felixMcp, WP_TOOLS), from Kyle's Web Developer kit (claude/hooks/
// web-guard.mjs browserCheck): only these Playwright tools, so page scripts (evaluate, run_code) and network tools stay
// closed whatever his tool list says; nothing typed into a field described as a password or sign-in code, and every field
// he types into described, so that check sees it; an upload only from the screen's uploads folder, where AnhTuan's drops
// land. ponytail: words on how he names the field, as in Kyle's kit; a key pressed one at a time is the written rule's.
const WP_BROWSER = new Set(
  ['navigate', 'navigate_back', 'snapshot', 'find', 'click', 'type', 'press_key', 'hover', 'select_option', 'handle_dialog', 'wait_for', 'take_screenshot', 'resize', 'tabs', 'close', 'fill_form', 'file_upload', 'console_messages'].map((t) => `browser_${t}`),
)
// Kyle's words, and WordPress's own password fields (wp-login.php #user_pass, pwd; the profile's pass1 and pass2)
const PASSWORD = /\bpass(word|code|phrase|\d)?\b|user_pass|\bpwd\b|mot de passe|\bpin\b|one-time code|\b2fa\b|\botp\b/i
const inside = (file, dir) => file === dir || file.startsWith(dir + path.sep)

/** Why Felix's own chat may not make this browser call, or ''. */
export function wpRefusal(name, input = {}) {
  const tool = name.replace(/^mcp__playwright__/, '')
  if (!WP_BROWSER.has(tool)) return `${tool} is off in Felix's browser: page scripts and network tools stay closed.`
  // web pages only, as Kyle's urlCheck: a javascript: or data: address is a page script, file: this Mac's files
  const url = String(input.url ?? '').trim()
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1].toLowerCase()
  if (tool === 'browser_navigate' && url !== 'about:blank' && scheme && scheme !== 'http' && scheme !== 'https')
    return 'Web pages only in Felix\'s browser: a javascript:, data: or file: address stays closed.'
  if (tool === 'browser_type' || tool === 'browser_fill_form') {
    const fields = tool === 'browser_type' ? [input] : Array.isArray(input.fields) ? input.fields : []
    if (fields.some((f) => !String(f?.element || f?.name || '').trim())) return 'Say which field it is: element (each form field\'s name) describes it.'
    if (fields.some((f) => PASSWORD.test([f?.element, f?.name, f?.target].join(' '))))
      return 'Passwords and sign-in codes are never yours: AnhTuan signs the site in himself (node screen/scripts/felix-login.mjs).'
  }
  if (tool === 'browser_file_upload') {
    let root = ''
    try {
      root = fs.realpathSync(uploadDir())
    } catch {}
    for (const p of input.paths ?? []) {
      let file = ''
      try {
        file = path.isAbsolute(String(p)) ? fs.realpathSync(String(p)) : '' // links followed, so none leads out
      } catch {}
      if (!root || !file || !inside(file, root)) return `An upload comes only from the screen's uploads folder, by its full path: ask AnhTuan to drop ${p} in your chat.`
    }
  }
  return ''
}

/**
 * The PreToolUse hook's answer for one tool call (scripts/tool-guard.mjs), '' to let it run. Without `dir`, a call of the
 * brain's: its SQL is read only, its RSVP carries no note, since a note to the organizer is a message he never tapped
 * Send on (AnhTuan, 2026-11-02), and its shell runs only PR_VIEW, and FIGMA_IMPORT when `figma` says this is Noah's or
 * Lucy's own chat; when `felix` says this is Felix's, his browser calls keep to wpRefusal. With `dir`, a Run step job's:
 * only the call its card shows (dir/step.json), and only once, which the file dir/ran marks.
 */
export function toolRefusal(name, input = {}, dir = '', figma = false, felix = false, callOnly = false) {
  if (!dir) {
    if (callOnly && !CALL_READS.has(name)) return 'A call is read only. Changes wait for AnhTuan to tap a card in chat.'
    if (felix && name.startsWith('mcp__playwright__')) return wpRefusal(name, input)
    if (name === SQL_TOOL) return readOnlySql(input.query)
    if (name === RSVP_TOOL && input.responseComment) return 'An RSVP from the screen carries no comment: answer again without responseComment.'
    const cmd = input.command ?? ''
    if (name === 'Bash' && !PR_VIEW.test(cmd) && !(figma && FIGMA_IMPORT.test(cmd)))
      return `The only shell command here is gh pr view https://github.com/<AnhTuan-hgm or hgmwebteam>/<repo>/pull/<number> --json <fields>, on its own${figma ? ', or node screen/scripts/figma-import.mjs <html file> <upload URL>' : ''}.`
    return ''
  }
  const step = JSON.parse(fs.readFileSync(path.join(dir, 'step.json'), 'utf8'))
  const why = notTheStep(step, name, input)
  if (why) return why
  try {
    fs.writeFileSync(path.join(dir, 'ran'), new Date().toISOString(), { flag: 'wx' })
  } catch {
    return 'This step already ran once.'
  }
  return ''
}

/**
 * --settings for a claude whose calls `matcher` names go through the hook first; `dir` for a Run step job; `mode` 'figma'
 * for Noah's or Lucy's own chat, where the import may run, or 'felix' for Felix's, where his browser keeps to wp-admin
 * work (argv[3], so argv[2] stays the step folder).
 */
export const guardSettings = (matcher, dir = '', mode = '') => {
  const command = `node "${path.join(HUB_ROOT, 'screen/scripts/tool-guard.mjs')}"${dir || mode ? ` "${dir}"` : ''}${mode ? ` ${mode}` : ''}`
  return JSON.stringify({ hooks: { PreToolUse: [{ matcher, hooks: [{ type: 'command', command }] }] } })
}

const STEP_RULES = [
  "This is AnhTuan's tap on Run for one live step. Make that one tool call, with the input exactly as given, and nothing else.",
  'A check lets through only that call, and only once.',
  "If it refuses a call that was not the step's (another tool, or an input that differs, which it names), the step is still unused: then make the step's call, exactly as given.",
  'Never make the step\'s call twice: once it went through, or the check says it already ran, stop.',
  'Then answer in one line: "Done: " and what came back, or "Failed: " and the error.',
].join(' ')
/** The step's one tool call's input, as the connector takes it. */
const stepInput = (s) =>
  s.step === 'supabase-sql'
    ? { project_id: s.target, query: s.value }
    : { selectSchema: { operation: 'manage-env-vars', params: { siteId: s.target, envVarKey: s.key, envVarValue: s.value, upsertEnvVar: true } } }
const stepAsk = (s) => `Make one call to ${STEP_TOOLS[s.step]} with this input, passed verbatim as one JSON object:\n${JSON.stringify(stepInput(s))}`

/** Arguments for the one-shot claude that makes a connector step's one call. */
export function stepArgs(step, dir) {
  return [
    '-p', stepAsk(step), '--output-format', 'json', '--no-session-persistence',
    '--tools', 'ToolSearch', '--permission-prompts', 'none', '--setting-sources', 'user,project',
    '--settings', guardSettings('mcp__.*', dir),
    '--allowedTools', `${STEP_TOOLS[step.step]},ToolSearch`,
    '--append-system-prompt', STEP_RULES,
  ]
}

/** A connector step: the one-shot claude (stepArgs), then what came back. It ran only if the hook let its call through. */
function stepJob(step) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-step-')) // 0700; the value may be a secret
  fs.writeFileSync(path.join(dir, 'step.json'), JSON.stringify(step), { mode: 0o600 })
  return new Promise((resolve) => {
    const job = spawn(CLAUDE_BIN, stepArgs(step, dir), { cwd: HUB_ROOT, env: claudeEnv({ ECC_GATEGUARD: 'off' }), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[step]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 3 * 60_000)
    let ended = false
    const done = (why) => {
      if (ended) return
      ended = true
      clearTimeout(stop)
      let said = why
      try {
        said ||= String(JSON.parse(out).result ?? '').trim()
      } catch {}
      const ran = fs.existsSync(path.join(dir, 'ran'))
      fs.rmSync(dir, { recursive: true, force: true })
      resolve(ran ? { ok: /^done\b/i.test(said), said: said || 'It ran; nothing came back.' } : { ok: false, said: `Not run: ${said || 'no call was made.'}` })
    }
    job.on('error', (err) => done(`the step job could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `the step job stopped (${code}).` : ''))
  })
}

const netlify = (args) =>
  new Promise((resolve, reject) =>
    execFile('netlify', args, { timeout: 120_000 }, (err, out, errOut) =>
      err ? reject(new Error(String(errOut || err.message).trim().split('\n').pop())) : resolve(out),
    ),
  )

/** Carry out one step he tapped Run on: { ok, said }. One the screen may not run throws (stepRefusal). */
export async function runStep(step, { run = gh, cli = netlify, job = stepJob } = {}) {
  const why = stepRefusal(step)
  if (why) throw new Error(why)
  if (step.step === 'github-repo') {
    const description = step.value ? ['--description', step.value.split('\n')[0].slice(0, 300)] : []
    const url = String(await run(['repo', 'create', step.target, '--private', '--add-readme', ...description])).trim()
    return { ok: true, said: `Created ${url || step.target}, private, with a README.` }
  }
  if (step.step === 'netlify-deploy') {
    const build = JSON.parse(await cli(['api', 'createSiteBuild', '--data', JSON.stringify({ site_id: step.target })]))
    return { ok: true, said: `Netlify started a build of the site's production branch (deploy ${build.deploy_id ?? build.id}); it is live once that deploy finishes.` }
  }
  return job(step)
}
