import type { EngineInterface, Register, RenderSurface, ThemeSetArgs } from 'claude-code'

// The one change: the words of messages and their headings in the code font.
// Everything else keeps the app's own look.
const LOOK: ThemeSetArgs = {
  style: {
    Text: { fontFamily: ['code'] },
    Heading: { fontFamily: ['code'] },
  },
}

// Desktop only. The theme is set only when the desktop app is one of the
// surfaces the session draws on, so a terminal, VS Code, `claude -p` or SDK
// session makes no theme call at all.
//
// `surface` is where the session draws when it starts; it may be null or
// `terminal` before the desktop client has attached, so the check also reads
// every attached surface, and the `session.attach` hook below covers a client
// that attaches later.
async function applyOnDesktop(
  $: EngineInterface,
  surface: RenderSurface | null,
): Promise<void> {
  try {
    const attached = await $.session.surfaces()

    if (surface !== 'desktop' && !attached.includes('desktop')) {
      return
    }

    await $.theme.set(LOOK)
  } catch (error) {
    // A build that does not take `style` throws. This can only happen with the
    // desktop app attached, so the line is shown there and nowhere else.
    $.ui.log(`code-font: ${String(error)}`)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await applyOnDesktop($, e.surface)

    return next(e)
  })

  // The desktop client can attach after the session has started. Setting the
  // theme again is safe: it replaces the theme with the same one.
  on('session.attach', { surface: 'desktop' }, async ($, e, next) => {
    await applyOnDesktop($, e.surface)

    return next(e)
  })
}
