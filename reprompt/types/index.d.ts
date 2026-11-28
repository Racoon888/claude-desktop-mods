export type RepromptPhase = 'idle' | 'working' | 'failed'

export type RepromptTask = 'reprompt' | 'research'

export type RepromptRun = {
  phase: RepromptPhase
  // Which button started the run, so the row can say what is happening.
  task: RepromptTask
  // When the run began, in the clock's milliseconds; 0 when none is running.
  // A run older than a few minutes is treated as cut off, not as still going.
  startedAt: number
  // Why a run could not go ahead, shown beside the buttons; '' shows nothing.
  note: string
}

declare module 'claude-code' {
  interface PluginState {
    reprompt: { run: Shaped<RepromptRun> }
  }
}
