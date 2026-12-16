import { atom, read, update } from 'claude-code'
import type { CommandRunResult, EngineInterface, PromptComposeSection, Register } from 'claude-code'

// Chit-chat is a per-conversation mode, toggled with /chitchat.
//
// The system prompt section never changes: changing it would invalidate the
// prompt cache and make the next request re-read the whole conversation at
// full price. Instead the section holds the rules and says which notice
// decides, and each switch appends a short notice to the conversation, which
// only extends the cache.

const USAGE = 'help|on|off|status|configure'
const CHITCHAT_HELP = [
  'Usage:',
  '  /chitchat help                             show this help and the current mode',
  '  /chitchat on                               short, conversational replies',
  '  /chitchat off                              usual, exhaustive replies',
  '  /chitchat status                           show the current mode',
  '  /chitchat configure                        show the parameters',
  '  /chitchat configure <name>:<value> ...     set one or more parameters',
  '  /chitchat configure reset [<name> ...]     reset parameters to their defaults (all if none named)',
].join('\n')
const SECTION_ID = 'chitchat-persona:chit-chat'
const TOAST = { on: '💬 chit-chat on', off: '💬 chit-chat off' }

const PREAMBLE = `# Chit-chat mode

The user switches chit-chat on and off with the /chitchat command. It is ON
unless the most recent chit-chat notice in the conversation says OFF.
- ON: follow the Conversation rules below, with the parameter values of the
  most recent chit-chat settings notice, or the defaults the rules list.
- OFF: ignore them and answer as you normally would, complete and thorough.`

const NOTICE = {
  on: 'Chit-chat notice: chit-chat is now ON. Follow the Conversation rules in your system prompt.',
  off: 'Chit-chat notice: chit-chat is now OFF. Ignore the Conversation rules and answer as you normally would, complete and thorough.',
} as const

const isOn = atom({ plugin: 'chitchat-persona', key: 'isOn' } as const, true)

type ParamType = 'boolean' | 'integer' | 'string'
type ParamValue = boolean | number | string
type Param = { type: ParamType; value: ParamValue; choices?: readonly string[]; min?: number }

// Keep in step with the Parameters line of prompts/chit-chat*.md.
const PARAMS: Record<string, Param> = {
  max_paragraphs: { type: 'integer', value: 3, min: 1 },
  sentences_per_paragraph: { type: 'integer', value: 3, min: 1 },
  max_lists: { type: 'integer', value: 1, min: 0 },
  topic_suggestion: { type: 'boolean', value: true },
  level: { type: 'string', value: 'auto', choices: ['auto', 'novice', 'peer', 'expert'] },
  report: { type: 'boolean', value: true },
  // Picks the rule file, so it changes the system prompt: one cache miss.
  merge_rules: { type: 'boolean', value: true },
}

// Only values that differ from the defaults are stored.
const overrides = atom({ plugin: 'chitchat-persona', key: 'params' } as const, {} as Record<string, ParamValue>)

const PERSONA_SUFFIX = '-persona.md'
const STYLE_SECTION_ID = 'chitchat-persona:output-style'

const RULES = { merged: 'prompts/chit-chat.md', classic: 'prompts/chit-chat-classic.md' } as const
const rules: { merged: string; classic: string } = { merged: '', classic: '' }
// The style this session actually uses, bridged persona included. Undefined
// until the first request is composed.
let activeStyle: string | null | undefined
// A session only knows the output styles that existed when it started, so a
// persona installed mid-session is injected here until the next restart.
// Loaded once per name so the system prompt, and its cache, stay stable.
const bridged = new Map<string, PromptComposeSection | null>()

async function personasIn($: EngineInterface, dir: string): Promise<string[]> {
  const entries = await $.fs.list(dir).catch(() => [])
  return entries
    .filter(f => f.kind === 'file' && f.name.endsWith(PERSONA_SUFFIX))
    .map(f => f.name.slice(0, -'.md'.length))
    .sort()
}

async function readStyle($: EngineInterface, name: string): Promise<string | undefined> {
  const home = await $.env.get('HOME')
  const dirs = ['.claude/output-styles', ...(home === undefined ? [] : [`${home}/.claude/output-styles`])]
  for (const dir of dirs) {
    const text = await $.fs.read(`${dir}/${name}.md`).catch(() => undefined)
    if (typeof text === 'string') return text
  }
  return undefined
}

// The persona style that settings select but the engine did not load, if any.
async function bridgeSection($: EngineInterface, engineStyle: string | null): Promise<{ name: string; section: PromptComposeSection } | null> {
  const wanted = await $.settings.read({ key: 'outputStyle' }).catch(() => undefined)
  if (typeof wanted !== 'string' || !wanted.endsWith('-persona') || wanted === engineStyle) return null
  if (!bridged.has(wanted)) {
    const text = await readStyle($, wanted)
    const body = text?.replace(/^---\n[\s\S]*?\n---\n/, '').trim()
    bridged.set(wanted, body
      ? {
          id: STYLE_SECTION_ID,
          text: `# Output Style: ${wanted}\n\nThis output style replaces any other output style above.\n\n${body}`,
          scope: 'session',
        }
      : null)
    if (body) $.ui.toast(`chitchat-persona: ${wanted} now applies to this conversation and to new sessions.`)
  }
  const found = bridged.get(wanted)
  return found ? { name: wanted, section: found } : null
}

async function personaReport($: EngineInterface): Promise<string> {
  // A persona selected in settings applies from the next reply, through the bridge.
  const wanted = (await $.settings.read({ key: 'outputStyle' }).catch(() => undefined)) as string | undefined
  const style = typeof wanted === 'string' && wanted.endsWith('-persona')
    ? wanted
    : activeStyle !== undefined ? activeStyle : wanted ?? null
  const home = await $.env.get('HOME')
  const user = home === undefined ? [] : await personasIn($, `${home}/.claude/output-styles`)
  const project = await personasIn($, '.claude/output-styles')

  const active = style === null || style === 'default'
    ? 'none (default output style)'
    : style.endsWith('-persona') ? style : `none (output style "${style}" is not a persona)`
  const list = (label: string, names: string[]) =>
    names.length === 0 ? [] : [`${label}:`, ...names.map(n => `  ${n === style ? '*' : '-'} ${n}`)]
  const lines = [...list('User', user), ...list('Project', project)]

  return [
    `Active persona: ${active}`,
    ...(await settingLines($)),
    lines.length === 0
      ? 'No personas defined. Create one with /persona create <term>.'
      : lines.join('\n'),
  ].join('\n')
}

const PERSONA_HINT = 'help|create|apply|remove'
const PERSONA_USAGE = {
  create: '/persona create <term or description> | /persona create edit <name>',
  apply: '/persona apply <name>',
  remove: '/persona remove <name>',
} as const
const PERSONA_HELP = [
  'Usage:',
  '  /persona help                show this help, the active persona and every defined one',
  '  /persona create <term>       create a persona from a term or description',
  '  /persona create edit <name>  edit an existing persona',
  '  /persona apply <name>        make a persona active, here and in new sessions',
  '  /persona remove <name>       delete a persona',
].join('\n')

// "mommy" and "mommy-persona" both name mommy-persona.
function styleName(arg: string): string {
  const name = arg.trim().replace(/\.md$/, '')
  return name.endsWith('-persona') ? name : `${name}-persona`
}

async function settingsFiles($: EngineInterface): Promise<string[]> {
  const home = await $.env.get('HOME')
  return ['.claude/settings.local.json', '.claude/settings.json', ...(home === undefined ? [] : [`${home}/.claude/settings.json`])]
}

async function readSettings($: EngineInterface, path: string): Promise<Record<string, unknown> | string> {
  const text = await $.fs.read(path).catch(() => undefined)
  if (typeof text !== 'string' || text.trim() === '') return {}
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  } catch {}
  return `${path} does not hold a JSON object`
}

// Project files outrank the user's, so write to the first one that sets
// outputStyle; the user's file when none does. assemble.py does the same.
async function setOutputStyle($: EngineInterface, style: string): Promise<string | undefined> {
  const files = await settingsFiles($)
  if (files.length < 3) return 'HOME is not set'
  for (const path of files) {
    const settings = await readSettings($, path)
    if (typeof settings === 'string') continue
    if (!('outputStyle' in settings) && path !== files[files.length - 1]) continue
    settings.outputStyle = style
    await $.fs.write(path, `${JSON.stringify(settings, null, 2)}\n`)
    return undefined
  }
  return 'no settings file could be read'
}

async function clearOutputStyle($: EngineInterface, style: string): Promise<void> {
  for (const path of await settingsFiles($)) {
    const settings = await readSettings($, path)
    if (typeof settings === 'string' || settings.outputStyle !== style) continue
    delete settings.outputStyle
    await $.fs.write(path, `${JSON.stringify(settings, null, 2)}\n`)
  }
}

async function stylePaths($: EngineInterface, style: string): Promise<string[]> {
  const home = await $.env.get('HOME')
  const dirs = ['.claude/output-styles', ...(home === undefined ? [] : [`${home}/.claude/output-styles`])]
  const found: string[] = []
  for (const dir of dirs) {
    if ((await personasIn($, dir)).includes(style)) found.push(`${dir}/${style}.md`)
  }
  return found
}

async function applyPersona($: EngineInterface, arg: string): Promise<string> {
  if (arg === '') return `Usage: ${PERSONA_USAGE.apply}\n${await personaReport($)}`
  const style = styleName(arg)
  if ((await stylePaths($, style)).length === 0) return `No persona named ${style}.\n${await personaReport($)}`
  const error = await setOutputStyle($, style)
  if (error !== undefined) return `Could not apply ${style}: ${error}`
  bridged.delete(style)
  return `${style} is now active, here and in new sessions.`
}

async function removePersona($: EngineInterface, arg: string): Promise<string> {
  if (arg === '') return `Usage: ${PERSONA_USAGE.remove}`
  const style = styleName(arg)
  const paths = await stylePaths($, style)
  if (paths.length === 0) return `No persona named ${style}.\n${await personaReport($)}`
  for (const path of paths) await $.fs.remove(path)
  bridged.delete(style)
  const lines = [`Removed ${paths.join(' and ')}.`]
  const wanted = await $.settings.read({ key: 'outputStyle' }).catch(() => undefined)
  if (wanted === style || activeStyle === style) {
    await clearOutputStyle($, style)
    lines.push('It was the active persona: the default output style applies from the next session.')
  }
  return lines.join('\n')
}

async function runPersona($: EngineInterface, args: string): Promise<CommandRunResult> {
  const [first = '', ...rest] = args.trim().split(/\s+/)
  const action = first.toLowerCase()
  const arg = rest.join(' ')
  if (action === '' || action === 'help') return { text: `${await personaReport($)}\n\n${PERSONA_HELP}` }
  if (action === 'apply') return { text: await applyPersona($, arg) }
  if (action === 'remove' || action === 'delete') return { text: await removePersona($, arg) }
  if (action === 'create') {
    if (arg === '') return { text: `Usage: ${PERSONA_USAGE.create}` }
    // $.command.run is refused inside a hook the session waits on, so it starts
    // from a timer once this answer is back.
    $.clock.after(0, () => {
      $.command.run({ command: 'chitchat-persona:persona-create', args: arg }).catch(err => {
        $.ui.toast(`chitchat-persona: could not start persona-create: ${String(err)}`)
      })
    })
    return { text: `Creating a persona from: ${arg}` }
  }
  return { text: `Unknown command: ${first}\n${PERSONA_HELP}` }
}

// Where outputStyle is set, highest precedence first; the first one wins.
async function settingLines($: EngineInterface): Promise<string[]> {
  const files = await settingsFiles($)
  const labels = ['Project, local', 'Project', 'User']
  const lines: string[] = []
  for (const [i, path] of files.entries()) {
    const settings = await readSettings($, path)
    const value = typeof settings === 'string' ? undefined : settings.outputStyle
    if (typeof value !== 'string') continue
    lines.push(`  ${labels[i]} setting (${path}): ${value}${lines.length === 0 ? ' (wins)' : ''}`)
  }
  return lines.length === 0 ? ['  No outputStyle setting: default output style.'] : lines
}

async function notify($: EngineInterface, on: boolean): Promise<void> {
  await appendText($, NOTICE[on ? 'on' : 'off'])
}

function show(value: ParamValue): string {
  return typeof value === 'boolean' ? (value ? 'on' : 'off') : typeof value === 'string' ? `"${value}"` : String(value)
}

function parseValue(name: string, raw: string): { value: ParamValue } | { error: string } {
  const param = PARAMS[name]!
  const text = raw.replace(/^"(.*)"$/, '$1')
  if (param.type === 'boolean') {
    if (/^(on|true|yes|1)$/i.test(text)) return { value: true }
    if (/^(off|false|no|0)$/i.test(text)) return { value: false }
    return { error: `${name} takes on or off, not "${raw}"` }
  }
  if (param.type === 'integer') {
    if (!/^-?\d+$/.test(text)) return { error: `${name} takes an integer, not "${raw}"` }
    const n = Number(text)
    return param.min !== undefined && n < param.min ? { error: `${name} must be at least ${param.min}` } : { value: n }
  }
  const value = text.toLowerCase()
  return param.choices && !param.choices.includes(value)
    ? { error: `${name} takes one of ${param.choices.join(', ')}, not "${raw}"` }
    : { value }
}

async function currentParams($: EngineInterface): Promise<Record<string, ParamValue>> {
  const stored = await read($, overrides)
  return Object.fromEntries(Object.entries(PARAMS).map(([k, p]) => [k, k in stored ? stored[k]! : p.value]))
}

async function configLines($: EngineInterface): Promise<string> {
  const values = await currentParams($)
  return Object.entries(PARAMS).map(([k, p]) => {
    const changed = values[k] !== p.value ? `  (default ${show(p.value)})` : ''
    return `    ${k}: ${p.type} = ${show(values[k]!)}${changed}`
  }).join('\n')
}

// Only the parameters the rule text reads go in the notice; merge_rules
// works through the system prompt.
async function settingsNotice($: EngineInterface): Promise<string> {
  const values = await currentParams($)
  const list = Object.keys(PARAMS).filter(k => k !== 'merge_rules').map(k => `${k} = ${show(values[k]!)}`).join(', ')
  return `Chit-chat settings notice: use these parameter values in the Conversation rules, replacing any earlier ones: ${list}.`
}

async function appendText($: EngineInterface, text: string): Promise<void> {
  await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } }).catch(() => undefined)
}

async function configure($: EngineInterface, args: string[]): Promise<string> {
  const usage = `/chitchat configure [reset] [<name>:<value> ...]`
  if (args.length === 0) return `/chitchat configure\n${await configLines($)}`
  const before = await read($, overrides)
  const next = { ...before }
  if (args[0]!.toLowerCase() === 'reset') {
    const names = args.slice(1)
    const unknown = names.filter(n => !(n in PARAMS))
    if (unknown.length > 0) return `Unknown parameter: ${unknown.join(', ')}\nKnown: ${Object.keys(PARAMS).join(', ')}`
    for (const n of names.length === 0 ? Object.keys(PARAMS) : names) delete next[n]
  } else {
    const errors: string[] = []
    for (const arg of args) {
      const i = arg.indexOf(':')
      const name = i < 0 ? arg : arg.slice(0, i)
      if (i < 0) { errors.push(`Expected <name>:<value>, got "${arg}"`); continue }
      if (!(name in PARAMS)) { errors.push(`Unknown parameter: ${name}`); continue }
      const parsed = parseValue(name, arg.slice(i + 1))
      if ('error' in parsed) { errors.push(parsed.error); continue }
      if (parsed.value === PARAMS[name]!.value) delete next[name]
      else next[name] = parsed.value
    }
    // All or nothing, so a typo never leaves a half-applied set.
    if (errors.length > 0) return `${errors.join('\n')}\nNothing changed. Usage: ${usage}`
  }
  await update($, overrides, () => next)
  const textChanged = Object.keys(PARAMS).some(k => k !== 'merge_rules' && before[k] !== next[k])
  if (textChanged) await appendText($, await settingsNotice($))
  const lines = [`/chitchat configure\n${await configLines($)}`]
  if (before.merge_rules !== next.merge_rules) lines.push('merge_rules changes the system prompt: the next reply re-reads the conversation uncached.')
  return lines.join('\n')
}

async function setMode($: EngineInterface, on: boolean): Promise<string> {
  const was = await read($, isOn)
  await update($, isOn, () => on)
  $.ui.toast(TOAST[on ? 'on' : 'off'], { place: 'bar' })
  if (was === on) return `Chit-chat is already ${on ? 'on' : 'off'}.`
  await notify($, on)
  return on
    ? 'Chit-chat on: short, conversational replies.'
    : 'Chit-chat off: usual, exhaustive replies.'
}

async function section($: EngineInterface): Promise<string> {
  return (await currentParams($)).merge_rules ? rules.merged : rules.classic
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    bridged.clear()
    for (const key of ['merged', 'classic'] as const) {
      try {
        rules[key] = `${PREAMBLE}\n\n${String(await $.fs.read(`${$.plugin.root}/${RULES[key]}`)).trim()}`
      } catch {
        rules[key] = ''
        $.ui.toast(`chitchat-persona: could not read ${RULES[key]}; chit-chat is unavailable with it.`)
      }
    }
    await $.command.register({
      name: 'chitchat',
      description: 'Chit-chat: turn short conversational replies on or off for this conversation',
      argumentHint: USAGE,
      immediate: true,
    })
    await $.command.register({
      name: 'persona',
      description: 'Personas: create, apply or remove one, or list them (chitchat-persona)',
      argumentHint: PERSONA_HINT,
      immediate: true,
    })
    if ((await read($, isOn)) && (await section($)) !== '') $.ui.toast(TOAST.on, { place: 'bar' })
    return result
  })

  on('command.run', { command: 'persona' }, ($, e) => runPersona($, e.args))

  on('command.run', { command: 'chitchat' }, async ($, e) => {
    const [first = '', ...rest] = e.args.trim().split(/\s+/)
    const action = first.toLowerCase()
    if (action === 'configure' || action === 'config') return { text: await configure($, rest) }
    if (action === 'on' || action === 'off') return { text: await setMode($, action === 'on') }
    const status = `Chit-chat is ${(await read($, isOn)) ? 'on' : 'off'} in this conversation.`
    if (action === 'status') return { text: status }
    if (action === '' || action === 'help') return { text: `${status}\n\n${CHITCHAT_HELP}` }
    return { text: `Unknown command: ${action}\n${CHITCHAT_HELP}` }
  })

  on('prompt.compose', async ($, e, next) => {
    const engineStyle = e.outputStyle?.name ?? null
    const style = await bridgeSection($, engineStyle)
    activeStyle = style?.name ?? engineStyle
    const composed = await next(e)
    const text = await section($)
    const extra: PromptComposeSection[] = [
      ...(style === null ? [] : [style.section]),
      ...(text === '' ? [] : [{ id: SECTION_ID, text, scope: 'session' as const }]),
    ]
    return extra.length === 0 ? composed : { ...composed, sections: [...composed.sections, ...extra] }
  })

  // Compaction may summarise the last notice away. The cache is rebuilt after
  // it anyway, so restating the mode then costs nothing extra. A precompute
  // installs nothing: the compaction that later installs it comes through here.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined && e.trigger !== 'precompute' && result.messages !== undefined) {
      await notify($, await read($, isOn))
      if (Object.keys(await read($, overrides)).some(k => k !== 'merge_rules')) await appendText($, await settingsNotice($))
    }
    return result
  })
}
