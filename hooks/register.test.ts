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

function engine(on: On, notices: string[]) {
  on('command.register', () => ({ value: { command: 'chitchat' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.read', () => ({ value: '## Conversation\n\n- **Answer first.**\n' }))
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
