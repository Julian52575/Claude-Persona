export type ChitchatMode = boolean

declare module 'claude-code' {
  interface PluginState {
    'chitchat-persona': { isOn: ChitchatMode }
  }
}
