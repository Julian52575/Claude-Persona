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
  on('ui.toast', () => ({ value: undefined }))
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
  const text = JSON.stringify(await chitchat($, 'loud'))
  expect(text).toContain('Unknown command: loud')
  expect(text).toContain('/chitchat on')
})

test('/chitchat help shows usage with the current mode', async ($, on) => {
  engine(on, [])
  await start($)
  for (const args of ['', 'help']) {
    const text = JSON.stringify(await chitchat($, args))
    expect(text).toContain('Chit-chat is on')
    expect(text).toContain('/chitchat off')
  }
  expect(JSON.stringify(await chitchat($, 'status'))).not.toContain('Usage:')
})

test('/chitchat configure prints every parameter with its type and value', async ($, on) => {
  engine(on, [])
  await start($)
  const text = JSON.stringify(await chitchat($, 'configure'))
  expect(text).toContain('max_paragraphs: integer = 3')
  expect(text).toContain('topic_suggestion: boolean = on')
  expect(text).toContain('level: string = \\"auto\\"')
})

test('/chitchat configure sets several parameters and sends one settings notice', async ($, on) => {
  const notices: string[] = []
  engine(on, notices)
  await start($)
  const before = await systemPrompt($)
  const text = JSON.stringify(await chitchat($, 'configure max_paragraphs:2 topic_suggestion:off level:expert'))
  expect(text).toContain('max_paragraphs: integer = 2  (default 3)')
  expect(text).toContain('topic_suggestion: boolean = off')
  expect(await systemPrompt($)).toBe(before)
  expect(notices.length).toBe(1)
  expect(notices[0]).toContain('max_paragraphs = 2')
  expect(notices[0]).toContain('level = \\"expert\\"')
})

test('/chitchat configure rejects the whole set on one bad value', async ($, on) => {
  const notices: string[] = []
  engine(on, notices)
  await start($)
  const text = JSON.stringify(await chitchat($, 'configure max_paragraphs:2 level:loud nope:1'))
  expect(text).toContain('level takes one of')
  expect(text).toContain('Unknown parameter: nope')
  expect(text).toContain('Nothing changed')
  expect(notices.length).toBe(0)
  expect(JSON.stringify(await chitchat($, 'configure'))).toContain('max_paragraphs: integer = 3')
})

test('/chitchat configure reset restores named parameters, or all', async ($, on) => {
  engine(on, [])
  await start($)
  await chitchat($, 'configure max_paragraphs:5 max_lists:0')
  let text = JSON.stringify(await chitchat($, 'configure reset max_paragraphs'))
  expect(text).toContain('max_paragraphs: integer = 3')
  expect(text).toContain('max_lists: integer = 0')
  text = JSON.stringify(await chitchat($, 'configure reset'))
  expect(text).toContain('max_lists: integer = 1')
  expect(JSON.stringify(await chitchat($, 'configure reset bogus'))).toContain('Unknown parameter: bogus')
})

test('merge_rules switches the rule file', async ($, on) => {
  engine(on, [], {
    'chit-chat.md': '## Conversation\n\n- **Scope.**\n',
    'chit-chat-classic.md': '## Conversation\n\n- **Quantity.**\n',
  })
  await start($)
  expect(await systemPrompt($)).toContain('Scope')
  const text = JSON.stringify(await chitchat($, 'configure merge_rules:off'))
  expect(text).toContain('uncached')
  expect(await systemPrompt($)).toContain('Quantity')
})

test('a compaction restates changed parameters', async ($, on) => {
  const notices: string[] = []
  engine(on, notices)
  await start($)
  await chitchat($, 'configure report:off')
  await $.session.compact({ trigger: 'auto', messages: SUMMARY })
  expect(notices.length).toBe(3)
  expect(notices[2]).toContain('report = off')
})

function persona($: Engine, args = '') {
  return $.command.run({
    command: 'persona',
    args,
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

test('/persona help shows usage with the personas', async ($, on) => {
  engine(on, [])
  styles(on, 'maid-persona')
  await start($)
  const text = JSON.stringify(await persona($, 'help'))
  expect(text).toContain('/persona apply <name>')
  expect(text).toContain('* maid-persona')
})

test('/persona subcommands without a name print their usage', async ($, on) => {
  engine(on, [])
  styles(on, undefined)
  await start($)
  for (const action of ['create', 'apply', 'remove']) {
    expect(JSON.stringify(await persona($, action))).toContain(`Usage: /persona ${action}`)
  }
  expect(JSON.stringify(await persona($, 'dance'))).toContain('Unknown command: dance')
  expect(JSON.stringify(await persona($, 'apply'))).toContain('- maid-persona')
})

test('/persona apply sets outputStyle in user settings', async ($, on) => {
  engine(on, [], { '/home/u/.claude/settings.json': '{"theme":"dark"}' })
  styles(on, undefined)
  const writes: Record<string, string> = {}
  on('fs.write', (_, e) => {
    writes[e.path] = e.text
    return { value: undefined }
  })
  await start($)
  expect(JSON.stringify(await persona($, 'apply maid'))).toContain('maid-persona is now active')
  expect(JSON.parse(writes['/home/u/.claude/settings.json'] ?? '{}')).toEqual({ theme: 'dark', outputStyle: 'maid-persona' })
  expect(JSON.stringify(await persona($, 'apply ghost'))).toContain('No persona named ghost-persona')
})

test('/persona apply writes the project file that sets outputStyle', async ($, on) => {
  engine(on, [], {
    '.claude/settings.local.json': '{"outputStyle":"mommy-persona"}',
    '/home/u/.claude/settings.json': '{}',
  })
  styles(on, 'mommy-persona')
  const writes: Record<string, string> = {}
  on('fs.write', (_, e) => {
    writes[e.path] = e.text
    return { value: undefined }
  })
  await start($)
  const report = JSON.stringify(await persona($))
  expect(report).toContain('Project, local setting')
  expect(report).toContain('mommy-persona (wins)')
  await persona($, 'apply maid')
  const written = Object.keys(writes)
  expect(written.length).toBe(1)
  expect(written[0]?.endsWith('.claude/settings.local.json')).toBe(true)
  expect(JSON.parse(writes[written[0] ?? ''] ?? '{}')).toEqual({ outputStyle: 'maid-persona' })
})

test('/persona remove deletes the file and resets an active persona', async ($, on) => {
  engine(on, [], { '/home/u/.claude/settings.json': '{"outputStyle":"mommy-persona"}' })
  styles(on, 'mommy-persona')
  const removed: string[] = []
  const writes: Record<string, string> = {}
  on('fs.remove', (_, e) => {
    removed.push(e.path)
    return { value: undefined }
  })
  on('fs.write', (_, e) => {
    writes[e.path] = e.text
    return { value: undefined }
  })
  await start($)
  const text = JSON.stringify(await persona($, 'delete mommy'))
  expect(removed).toEqual(['/home/u/.claude/output-styles/mommy-persona.md'])
  expect(text).toContain('It was the active persona')
  expect(JSON.parse(writes['/home/u/.claude/settings.json'] ?? '{}')).toEqual({})
})

const STYLE = 'chitchat-persona:output-style'
const MOMMY = '---\nname: mommy-persona\n---\n\n## Persona\n\nPlay mommy.\n'

function installed(on: On, outputStyle: string, files: Record<string, string>) {
  engine(on, [], files)
  on('env.get', () => ({ value: '/home/u' }))
  on('settings.read', () => ({ value: { outputStyle } }))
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
