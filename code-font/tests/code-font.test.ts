import { expect, test } from 'claude-code/testing'
import type { On, RenderSurface } from 'claude-code'

// Counts the theme calls and answers the session's attached surfaces.
function setup(on: On, attached: readonly RenderSurface[]) {
  const seen = { themes: 0, last: undefined as unknown }

  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.attach', (_, e) => ({ clientId: e.clientId }))
  on('session.surfaces', () => ({ value: attached }))
  on('theme.set', (_, e) => {
    seen.themes += 1
    seen.last = e

    return { value: { isDrawn: true, requestId: 'theme' } }
  })

  return seen
}

test('a terminal session makes no theme call', async ($, on) => {
  const seen = setup(on, ['terminal'])

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(seen.themes).toBe(0)
})

test('a session that draws nowhere (claude -p, the SDK) makes no theme call', async ($, on) => {
  const seen = setup(on, [])

  await $.session.start({ cwd: '/', surface: null, isInteractive: false })

  expect(seen.themes).toBe(0)
})

test('the desktop app at session start gets the code font', async ($, on) => {
  const seen = setup(on, ['desktop'])

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(seen.themes).toBe(1)
  expect(JSON.stringify(seen.last)).toContain('code')
})

test('a desktop client already attached when the surface reads null still counts', async ($, on) => {
  const seen = setup(on, ['desktop'])

  await $.session.start({ cwd: '/', surface: null, isInteractive: true })

  expect(seen.themes).toBe(1)
})

test('a desktop client that attaches after the session started gets it then', async ($, on) => {
  const attached: RenderSurface[] = []
  const seen = setup(on, attached)

  await $.session.start({ cwd: '/', surface: null, isInteractive: true })
  expect(seen.themes).toBe(0)

  attached.push('desktop')
  await $.session.attach({ surface: 'desktop', clientId: 'desktop:default' })

  expect(seen.themes).toBe(1)
})

test('another surface attaching does nothing', async ($, on) => {
  const seen = setup(on, ['terminal', 'mobile'])

  await $.session.attach({ surface: 'mobile', clientId: 'phone' })
  await $.session.attach({ surface: 'vscode', clientId: 'editor' })

  expect(seen.themes).toBe(0)
})
