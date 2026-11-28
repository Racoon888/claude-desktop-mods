import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'reprompt',
  component: 'AbovePrompt',
  requestId: 'reprompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 4,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 4 },
    view: {},
  },
} as const

const USAGE = {
  input_tokens: 10,
  output_tokens: 10,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
}

test('Reprompt rewrites the draft with the conversation and says nothing after', async ($, on) => {
  const clock = mock.clock(on)
  let box = 'make it work with the other one'
  let asked = ''

  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => {
    box = e.text

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({
    value: [
      { role: 'user', content: [{ type: 'text', text: 'Build a CSV exporter for the orders table.' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'Done: exportOrders() in orders.ts.' }] },
    ],
  }))
  on('model.complete', (_, e) => {
    asked = String(e.prompt)

    return {
      value: { isAnswered: true, text: 'A clearer, longer prompt.', usage: USAGE },
    }
  })

  for (const surface of ['desktop'] as const) {
    box = 'make it work with the other one'
    const ui = await $.ui.mount({ ...BAND, surface })

    await ui.press({ key: 'reprompt' })

    await clock.settle()

    expect(box).toBe('A clearer, longer prompt.')
    expect(asked).toContain('Build a CSV exporter')
    expect(asked).toContain('make it work with the other one')

    // No success message and no Undo control after a rewrite.
    expect(await ui.find({ type: 'Text', text: /Rewritten/ })).toBeUndefined()
    expect(await ui.find({ key: 'undo' })).toBeUndefined()
    expect(await ui.find({ type: 'Button', text: /Undo/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('an empty draft is not sent to the model', async ($, on) => {
  const clock = mock.clock(on)
  let calls = 0

  on('prompt.read', () => ({ value: { text: '   ', cursor: 0 } }))
  on('model.complete', () => {
    calls += 1

    return { value: { isAnswered: true, text: 'x', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(calls).toBe(0)
  expect(await ui.find({ type: 'Text', text: /Type a draft first/ })).toBeDefined()
  await ui.unmount()
})

test('a failed model call leaves the draft alone and says so', async ($, on) => {
  const clock = mock.clock(on)
  let wrote = false

  on('prompt.read', () => ({ value: { text: 'fix the bug', cursor: 11 } }))
  on('prompt.fill', (_, e) => {
    wrote = true

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('model.complete', () => ({
    value: { isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded', usage: USAGE },
  }))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(wrote).toBe(false)
  expect(await ui.find({ type: 'Text', text: /Reprompt failed/ })).toBeDefined()
  await ui.unmount()
})

test('Research writes a research prompt that saves a report and says nothing after', async ($, on) => {
  const clock = mock.clock(on)
  let box = 'how do other apps do offline sync'
  let system = ''
  let room = 0

  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => {
    box = e.text

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('model.complete', (_, e) => {
    system = String(e.system)
    room = e.maxTokens ?? 0

    return {
      value: { isAnswered: true, text: 'Research offline sync approaches.', usage: USAGE },
    }
  })

  for (const surface of ['desktop'] as const) {
    box = 'how do other apps do offline sync'
    const ui = await $.ui.mount({ ...BAND, surface })

    await ui.press({ key: 'research' })

    await clock.settle()

    // The topic is expanded into a long sectioned prompt, not echoed back.
    for (const section of ['Background', 'Key questions', 'Subtopics', 'Sources and method', 'Desired output']) {
      expect(system).toContain(section)
    }
    expect(system).toContain('do not just echo their words back')
    expect(room).toBeGreaterThanOrEqual(4096)
    expect(box).toContain('Research offline sync approaches.')
    expect(box).toContain('research-report.md')
    expect(box).toContain('do not start implementing yet')

    expect(await ui.find({ type: 'Text', text: /ready/ })).toBeUndefined()
    expect(await ui.find({ key: 'undo' })).toBeUndefined()
    await ui.unmount()
  }
})

test('Research with an empty draft says so and calls no model', async ($, on) => {
  const clock = mock.clock(on)
  let calls = 0

  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('model.complete', () => {
    calls += 1

    return { value: { isAnswered: true, text: 'x', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'research' })
  await clock.settle()

  expect(calls).toBe(0)
  expect(await ui.find({ type: 'Text', text: /Type a draft first/ })).toBeDefined()
  await ui.unmount()
})

test('Reprompt carries the saved research report when one exists', async ($, on) => {
  const clock = mock.clock(on)
  let asked = ''
  let system = ''

  on('prompt.read', () => ({ value: { text: 'build the sync', cursor: 14 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('fs.exists', () => ({ value: true }))
  on('fs.read', () => ({ value: 'FINDING: use CRDTs for conflict-free merges.' }))
  on('model.complete', (_, e) => {
    asked = String(e.prompt)
    system = String(e.system)

    return { value: { isAnswered: true, text: 'A prompt using CRDTs.', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(asked).toContain('FINDING: use CRDTs')
  expect(system).toContain('research_report')
  expect(await ui.find({ type: 'Text', text: /research-report.md/ })).toBeUndefined()
  await ui.unmount()
})

test('Reprompt without a report does not mention one', async ($, on) => {
  const clock = mock.clock(on)
  let asked = ''

  on('prompt.read', () => ({ value: { text: 'build the sync', cursor: 14 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('fs.exists', () => ({ value: false }))
  on('model.complete', (_, e) => {
    asked = String(e.prompt)

    return { value: { isAnswered: true, text: 'A prompt.', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(asked).not.toContain('research_report')
  await ui.unmount()
})

test('a press returns at once while a slow model call is still running', async ($, on) => {
  const clock = mock.clock(on)
  let box = 'sync the orders'

  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => {
    box = e.text

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('model.complete', async () => {
    await clock.sleep(60_000)

    return { value: { isAnswered: true, text: 'The slow rewrite.', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  // If the press waited for the model call, this would never return.
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(box).toBe('sync the orders')
  expect(await ui.find({ type: 'Text', text: /Reprompting/ })).toBeDefined()

  await clock.advance(60_000)

  expect(box).toBe('The slow rewrite.')
  expect(await ui.find({ type: 'Text', text: /Reprompting/ })).toBeUndefined()
  await ui.unmount()
})
// Desktop only: every other surface gets the engine's drawing back unchanged.
test('on any surface but desktop the mod draws nothing', async ($, on) => {
  const clock = mock.clock(on)
  let calls = 0

  on('prompt.read', () => {
    calls += 1

    return { value: { text: 'x', cursor: 1 } }
  })
  on('model.complete', () => {
    calls += 1

    return { value: { isAnswered: true, text: 'x', usage: USAGE } }
  })

  for (const surface of ['terminal', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Button' })).toBeUndefined()
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    await ui.unmount()
  }

  await clock.settle()
  expect(calls).toBe(0)
})

test('starting a session on any surface does nothing', async ($, on) => {
  const clock = mock.clock(on)
  let calls = 0

  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('model.complete', () => {
    calls += 1

    return { value: { isAnswered: true, text: 'x', usage: USAGE } }
  })

  for (const surface of ['terminal', 'desktop', null] as const) {
    await $.session.start({ cwd: '/', surface, isInteractive: surface !== null })
  }

  await clock.settle()
  expect(calls).toBe(0)
})

test('Reprompt asks its questions in the Q and A format and folds answers in', async ($, on) => {
  const clock = mock.clock(on)
  let system = ''

  on('prompt.read', () => ({ value: { text: 'add dark mode', cursor: 13 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('model.complete', (_, e) => {
    system = String(e.system)

    return { value: { isAnswered: true, text: 'A prompt.', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  // The format the questions must take, and the rules that make loose answers
  // add up to a plan.
  expect(system).toContain('Q: <question>')
  expect(system).toContain('A:')
  expect(system).toContain("(If left blank: I'll assume ...)")
  expect(system).toContain('becomes a detailed plan')
  // How a draft that already holds answers is handled.
  expect(system).toContain('If the draft already contains Q: and A: lines')
  // No attachment rules when the conversation has none.
  expect(system).not.toContain('Attachments.')
  await ui.unmount()
})

test('with an attachment in the conversation, Reprompt reads it through a fork', async ($, on) => {
  const clock = mock.clock(on)
  let forked = ''
  let completes = 0

  on('prompt.read', () => ({ value: { text: 'fix what is in the screenshot', cursor: 29 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({
    value: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Here is the error.' },
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
        ],
      },
    ],
  }))
  on('model.fork', (_, e) => {
    forked = e.prompt

    return { value: { isAnswered: true, text: 'A prompt about the error.', usage: USAGE } }
  })
  on('model.complete', () => {
    completes += 1

    return { value: { isAnswered: true, text: 'x', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(completes).toBe(0)
  expect(forked).toContain('Attachments.')
  expect(forked).toContain('Q: <question>')
  expect(forked).toContain('fix what is in the screenshot')
  await ui.unmount()
})

test('a fork with nothing to fork falls back to a text call', async ($, on) => {
  const clock = mock.clock(on)
  let asked = ''

  on('prompt.read', () => ({ value: { text: 'fix the screenshot issue', cursor: 24 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({
    value: [{ role: 'user', content: [{ type: 'image', source: {} }] }],
  }))
  on('model.fork', () => ({ value: { isAnswered: false, reason: 'nothing-to-fork', usage: USAGE } }))
  on('model.complete', (_, e) => {
    asked = String(e.prompt)

    return { value: { isAnswered: true, text: 'A prompt.', usage: USAGE } }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'reprompt' })
  await clock.settle()

  expect(asked).toContain('[image attached]')
  await ui.unmount()
})

test('a run left "working" by a reload is treated as over', async ($, on) => {
  const clock = mock.clock(on)

  on('prompt.read', () => ({ value: { text: 'sync the orders', cursor: 15 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.messages', () => ({ value: [] }))
  on('model.complete', async () => {
    await clock.sleep(1_000_000)

    return { value: { isAnswered: true, text: 'late', usage: USAGE } }
  })

  const first = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await first.press({ key: 'reprompt' })
  await clock.settle()
  expect(await first.find({ type: 'Text', text: /Reprompting/ })).toBeDefined()

  // Longer than any model call may take: whatever was running is gone.
  await clock.set(250_000)
  await first.unmount()
  const second = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(await second.find({ type: 'Text', text: /Reprompting/ })).toBeUndefined()
  expect(await second.find({ type: 'Button' })).toBeDefined()
  await second.unmount()
})