import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On, SessionMessage } from 'claude-code'

const SECTION = 'chitchat-persona:chit-chat'
const SUMMARY: SessionMessage[] = [{ role: 'user', text: 'Summary of the conversation so far.', toolUses: [] }]
const BASE = [{ id: 'intro', text: 'You are Claude.', scope: 'shared' as const }]

const COMPOSE = {
  model: 'claude-opus-5-5',
  promptModel: 'claude-opus-5-5',
  surfaces: ['terminal'],
  tools: [],
  outputStyle: null,
  traits: [],
} as const

function chitchat($: Engine, args: string) {
  return $.command.run({
    command: 'chitchat',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
}

function engine(on: On, notices: string[], files: Record<string, string> = {}) {
  on('command.register', () => ({ value: { command: 'chitchat' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.read', (_, e) => {
    // Relative paths reach the engine resolved against the working directory.
    const key = Object.keys(files).find(k =>
      e.path === k || (!k.startsWith('/') && !e.path.startsWith('/home/u/') && e.path.endsWith(`/${k}`)))
    if (key !== undefined) return { value: files[key] ?? '' }
    if (e.path.endsWith('chit-chat.md')) return { value: '## Conversation\n\n- **Answer first.**\n' }
    throw new Error(`ENOENT: ${e.path}`)
  })
  on('prompt.compose', () => ({ sections: BASE }))
  on('session.compact', () => ({ messages: SUMMARY }))
  on('ui.status', () => ({ value: undefined }))
  on('session.append', (_, e, next) => {
    notices.push(JSON.stringify(e))
    return next(e)
  })
}

async function start($: Engine) {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

async function systemPrompt($: Engine) {
  return JSON.stringify((await $.prompt.compose(COMPOSE)).sections)
}

test('the chit-chat section is added last', async ($, on) => {
  engine(on, [])
  await start($)
  const { sections } = await $.prompt.compose(COMPOSE)
  expect(sections.map(s => s.id)).toEqual(['intro', SECTION])
  expect(sections[1]?.text).toContain('Answer first')
})

test('switching never changes the system prompt, so the cache holds', async ($, on) => {
  const notices: string[] = []
  engine(on, notices)
  await start($)
  const before = await systemPrompt($)

  expect(JSON.stringify(await chitchat($, 'off'))).toContain('Chit-chat off')
  expect(await systemPrompt($)).toBe(before)
  await chitchat($, 'on')
  expect(await systemPrompt($)).toBe(before)

  expect(notices.length).toBe(2)
  expect(notices[0]).toContain('now OFF')
  expect(notices[1]).toContain('now ON')
})

test('repeating the current mode sends no notice', async ($, on) => {
  const notices: string[] = []
  engine(on, notices)
  await start($)
  expect(JSON.stringify(await chitchat($, 'on'))).toContain('already on')
  expect(notices.length).toBe(0)
})

test('a compaction restates the mode; a precompute does not', async ($, on) => {
  const notices: string[] = []
  engine(on, notices)
  await start($)
  await chitchat($, 'off')

  await $.session.compact({ trigger: 'precompute', messages: SUMMARY })
  expect(notices.length).toBe(1)

  await $.session.compact({ trigger: 'auto', messages: SUMMARY })
  expect(notices.length).toBe(2)
  expect(notices[1]).toContain('now OFF')
})

test('an unknown argument shows usage', async ($, on) => {
  engine(on, [])
  await start($)
  expect(JSON.stringify(await chitchat($, 'loud'))).toContain('Usage: /chitchat')
})

function persona($: Engine) {
  return $.command.run({
    command: 'persona',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
}

function file(name: string) {
  return { name, kind: 'file' as const, size: 1, mtimeMs: 0, isLink: false }
}

function styles(on: On, outputStyle: string | undefined) {
  on('env.get', () => ({ value: '/home/u' }))
  on('settings.read', () => ({ value: outputStyle === undefined ? {} : { outputStyle } }))
  on('fs.list', (_, e) => ({
    value: e.path === '/home/u/.claude/output-styles'
      ? [file('mommy-persona.md'), file('maid-persona.md'), file('terse.md')]
      : [],
  }))
}

test('/persona lists persona styles and marks the active one', async ($, on) => {
  engine(on, [])
  styles(on, undefined)
  await start($)
  await $.prompt.compose({ ...COMPOSE, outputStyle: { name: 'mommy-persona', isKeepingCodingInstructions: true } })
  const text = JSON.stringify(await persona($))
  expect(text).toContain('Active persona: mommy-persona')
  expect(text).toContain('* mommy-persona')
  expect(text).toContain('- maid-persona')
  expect(text).not.toContain('terse')
})

test('/persona falls back to settings before the first request', async ($, on) => {
  engine(on, [])
  styles(on, 'maid-persona')
  await start($)
  expect(JSON.stringify(await persona($))).toContain('Active persona: maid-persona')
})

test('/persona reports a non-persona style as no persona', async ($, on) => {
  engine(on, [])
  styles(on, undefined)
  await start($)
  await $.prompt.compose({ ...COMPOSE, outputStyle: { name: 'Explanatory', isKeepingCodingInstructions: true } })
  expect(JSON.stringify(await persona($))).toContain('is not a persona')
})

const STYLE = 'chitchat-persona:output-style'
const MOMMY = '---\nname: mommy-persona\n---\n\n## Persona\n\nPlay mommy.\n'

function installed(on: On, outputStyle: string, files: Record<string, string>) {
  engine(on, [], files)
  on('env.get', () => ({ value: '/home/u' }))
  on('settings.read', () => ({ value: { outputStyle } }))
  on('ui.toast', () => ({ value: undefined }))
}

test('a persona selected after start is injected until restart', async ($, on) => {
  installed(on, 'mommy-persona', { '/home/u/.claude/output-styles/mommy-persona.md': MOMMY })
  await start($)
  const { sections } = await $.prompt.compose(COMPOSE)
  expect(sections.map(s => s.id)).toEqual(['intro', STYLE, SECTION])
  expect(sections[1]?.text).toContain('Play mommy.')
  expect(sections[1]?.text).not.toContain('name: mommy-persona')
  expect(JSON.stringify(await persona($))).toContain('Active persona: mommy-persona')
})

test('a project persona wins over the user one', async ($, on) => {
  installed(on, 'mommy-persona', {
    '.claude/output-styles/mommy-persona.md': 'Project mommy.',
    '/home/u/.claude/output-styles/mommy-persona.md': MOMMY,
  })
  await start($)
  expect(await systemPrompt($)).toContain('Project mommy.')
})

test('nothing is injected when the engine already loaded the persona', async ($, on) => {
  installed(on, 'mommy-persona', { '/home/u/.claude/output-styles/mommy-persona.md': MOMMY })
  await start($)
  const { sections } = await $.prompt.compose({ ...COMPOSE, outputStyle: { name: 'mommy-persona', isKeepingCodingInstructions: true } })
  expect(sections.map(s => s.id)).toEqual(['intro', SECTION])
})

test('a missing style file or a non-persona style injects nothing', async ($, on) => {
  installed(on, 'ghost-persona', {})
  await start($)
  expect(await systemPrompt($)).not.toContain(STYLE)
})
