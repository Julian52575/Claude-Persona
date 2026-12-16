import { atom, read, update } from 'claude-code'
import type { CommandRunResult, EngineInterface, PromptComposeSection, Register } from 'claude-code'

// Chit-chat is a per-conversation mode, toggled with /chitchat.
//
// The system prompt section never changes: changing it would invalidate the
// prompt cache and make the next request re-read the whole conversation at
// full price. Instead the section holds the rules and says which notice
// decides, and each switch appends a short notice to the conversation, which
// only extends the cache.

const USAGE = '[on|off|status]'
const SECTION_ID = 'chitchat-persona:chit-chat'
const TOAST = { on: '💬 chit-chat on', off: '💬 chit-chat off' }

const PREAMBLE = `# Chit-chat mode

The user switches chit-chat on and off with the /chitchat command. It is ON
unless the most recent chit-chat notice in the conversation says OFF.
- ON: follow the Conversation rules below.
- OFF: ignore them and answer as you normally would, complete and thorough.`

const NOTICE = {
  on: 'Chit-chat notice: chit-chat is now ON. Follow the Conversation rules in your system prompt.',
  off: 'Chit-chat notice: chit-chat is now OFF. Ignore the Conversation rules and answer as you normally would, complete and thorough.',
} as const

const isOn = atom({ plugin: 'chitchat-persona', key: 'isOn' } as const, true)

const PERSONA_SUFFIX = '-persona.md'
const STYLE_SECTION_ID = 'chitchat-persona:output-style'

let section = ''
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
  const style = activeStyle !== undefined
    ? activeStyle
    : ((await $.settings.read({ key: 'outputStyle' }).catch(() => undefined)) as string | undefined) ?? null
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

async function userSettingsPath($: EngineInterface): Promise<string | undefined> {
  const home = await $.env.get('HOME')
  return home === undefined ? undefined : `${home}/.claude/settings.json`
}

// Same file and key as the skill's assemble.py, so both stay in step.
async function setOutputStyle($: EngineInterface, style: string | undefined): Promise<string | undefined> {
  const path = await userSettingsPath($)
  if (path === undefined) return 'HOME is not set'
  let settings: Record<string, unknown> = {}
  try {
    const text = await $.fs.read(path).catch(() => undefined)
    if (typeof text === 'string' && text.trim() !== '') settings = JSON.parse(text)
  } catch (err) {
    return `could not read ${path}: ${String(err)}`
  }
  if (typeof settings !== 'object' || settings === null || Array.isArray(settings)) return `${path} does not hold a JSON object`
  if (style === undefined) delete settings.outputStyle
  else settings.outputStyle = style
  await $.fs.write(path, `${JSON.stringify(settings, null, 2)}\n`)
  return undefined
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
    const error = await setOutputStyle($, undefined)
    lines.push(error === undefined
      ? 'It was the active persona: the default output style applies from the next session.'
      : `It was the active persona, but outputStyle could not be reset: ${error}`)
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
    return $.command.run({ command: 'chitchat-persona:persona-create', args: arg })
  }
  return { text: `Unknown command: ${first}\n${PERSONA_HELP}` }
}

async function notify($: EngineInterface, on: boolean): Promise<void> {
  await $.session
    .append({ message: { type: 'user', content: [{ type: 'text', text: NOTICE[on ? 'on' : 'off'] }] } })
    .catch(() => undefined)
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

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    bridged.clear()
    try {
      const rules = String(await $.fs.read(`${$.plugin.root}/prompts/chit-chat.md`)).trim()
      section = `${PREAMBLE}\n\n${rules}`
    } catch {
      section = ''
      $.ui.toast('chitchat-persona: could not read prompts/chit-chat.md; chit-chat is unavailable.')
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
    if ((await read($, isOn)) && section !== '') $.ui.toast(TOAST.on, { place: 'bar' })
    return result
  })

  on('command.run', { command: 'persona' }, ($, e) => runPersona($, e.args))

  on('command.run', { command: 'chitchat' }, async ($, e) => {
    const action = e.args.trim().toLowerCase()
    if (action === 'on' || action === 'off') return { text: await setMode($, action === 'on') }
    if (action === '' || action === 'status') {
      return { text: `Chit-chat is ${(await read($, isOn)) ? 'on' : 'off'} in this conversation. Usage: /chitchat ${USAGE}` }
    }
    return { text: `Usage: /chitchat ${USAGE}` }
  })

  on('prompt.compose', async ($, e, next) => {
    const engineStyle = e.outputStyle?.name ?? null
    const style = await bridgeSection($, engineStyle)
    activeStyle = style?.name ?? engineStyle
    const composed = await next(e)
    const extra: PromptComposeSection[] = [
      ...(style === null ? [] : [style.section]),
      ...(section === '' ? [] : [{ id: SECTION_ID, text: section, scope: 'session' as const }]),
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
    }
    return result
  })
}
