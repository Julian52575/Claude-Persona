import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

// Chit-chat is a per-conversation mode, toggled with /chitchat.
//
// The system prompt section never changes: changing it would invalidate the
// prompt cache and make the next request re-read the whole conversation at
// full price. Instead the section holds the rules and says which notice
// decides, and each switch appends a short notice to the conversation, which
// only extends the cache.

const USAGE = '[on|off|status]'
const SECTION_ID = 'chitchat-persona:chit-chat'
const STATUS = '💬 chit-chat'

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

let section = ''

async function notify($: EngineInterface, on: boolean): Promise<void> {
  await $.session
    .append({ message: { type: 'user', content: [{ type: 'text', text: NOTICE[on ? 'on' : 'off'] }] } })
    .catch(() => undefined)
}

async function setMode($: EngineInterface, on: boolean): Promise<string> {
  const was = await read($, isOn)
  await update($, isOn, () => on)
  $.ui.status(on ? STATUS : undefined)
  if (was === on) return `Chit-chat is already ${on ? 'on' : 'off'}.`
  await notify($, on)
  return on
    ? 'Chit-chat on: short, conversational replies.'
    : 'Chit-chat off: usual, exhaustive replies.'
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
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
    $.ui.status((await read($, isOn)) && section !== '' ? STATUS : undefined)
    return result
  })

  on('command.run', { command: 'chitchat' }, async ($, e) => {
    const action = e.args.trim().toLowerCase()
    if (action === 'on' || action === 'off') return { text: await setMode($, action === 'on') }
    if (action === '' || action === 'status') {
      return { text: `Chit-chat is ${(await read($, isOn)) ? 'on' : 'off'} in this conversation. Usage: /chitchat ${USAGE}` }
    }
    return { text: `Usage: /chitchat ${USAGE}` }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (section === '') return composed
    return {
      ...composed,
      sections: [...composed.sections, { id: SECTION_ID, text: section, scope: 'session' }],
    }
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
