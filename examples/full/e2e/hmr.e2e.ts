// HMR E2E: start the demo dev server (Bun.serve HTML entry +
// development.hmr, plugin via bunfig.toml), then verify in a real
// Chromium that
//   1. editing a route component hot updates with state preserved,
//   2. editing a plain component Fast Refreshes with state preserved,
//   3. adding a new route file does not force a full page reload.
// A window marker proves no reload happened; the counter proves state
// survived. Edited files are restored afterwards.
//
// Run: bun run demo:e2e:hmr   (needs a Chromium; see demo.e2e.ts)
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { chromium, type Page } from 'playwright-core'

const root = path.join(import.meta.dir, '..')
const port = 3107
const origin = `http://localhost:${port}`

function findChromium(): string | undefined {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  const cache = path.join(homedir(), '.cache/ms-playwright')
  if (!existsSync(cache)) return undefined
  for (const dir of readdirSync(cache).sort().reverse()) {
    for (const rel of [
      'chrome-headless-shell-linux64/chrome-headless-shell',
      'chrome-linux64/chrome',
      'chrome-linux/chrome',
    ]) {
      const candidate = path.join(cache, dir, rel)
      if (existsSync(candidate)) return candidate
    }
  }
  return undefined
}

let passed = 0
let failed = 0
async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn()
    passed++
    console.log(`  ok - ${name}`)
  } catch (error) {
    failed++
    console.error(`  FAIL - ${name}: ${(error as Error).message}`)
  }
}
function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message)
}
async function waitText(page: Page, text: string) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), text, {
    timeout: 15000,
  })
}
async function markerAlive(page: Page) {
  const marker = await page.evaluate(
    () => (window as unknown as { __hmrMarker?: number }).__hmrMarker,
  )
  assert(marker === 42, 'page reloaded (window marker lost)')
}

const server = Bun.spawn([process.execPath, 'run', 'dev.ts'], {
  cwd: root,
  env: { ...process.env, PORT: String(port) },
  stdout: 'pipe',
  stderr: 'pipe',
})
// Wait for the dev server to answer.
for (let i = 0; i < 100; i++) {
  try {
    const res = await fetch(`${origin}/`)
    if (res.ok) break
  } catch {
    // not up yet
  }
  await Bun.sleep(200)
}

const indexRoute = path.join(root, 'src/routes/_app.index.tsx')
const counterFile = path.join(root, 'src/counter.tsx')
const probeRoute = path.join(root, 'src/routes/_app.hmr-probe.tsx')
const originalIndex = await Bun.file(indexRoute).text()
const originalCounter = await Bun.file(counterFile).text()

const browser = await chromium.launch({
  executablePath: findChromium(),
  args: ['--no-sandbox'],
})

try {
  const page = await browser.newPage()
  page.setDefaultTimeout(15000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await check('dev server loads, login guard, sign in', async () => {
    await page.goto(`${origin}/`)
    await waitText(page, 'Sign in as demo user')
    await page
      .getByRole('button', { name: 'Sign in as demo user' })
      .first()
      .click()
    await waitText(page, 'Home (index route)')
    await page.evaluate(() => {
      ;(window as unknown as { __hmrMarker?: number }).__hmrMarker = 42
    })
    // Bump the counter twice; HMR must preserve this state.
    const counter = page.getByRole('button', { name: /HMR counter/ })
    await counter.click()
    await counter.click()
    await waitText(page, 'HMR counter: 2')
  })

  await check(
    'editing route component hot updates, state preserved, no reload',
    async () => {
      await Bun.write(
        indexRoute,
        originalIndex.replace(
          'Home (index route)',
          'Home (index route, hot edited)',
        ),
      )
      await waitText(page, 'Home (index route, hot edited)')
      await waitText(page, 'HMR counter: 2')
      await markerAlive(page)
    },
  )

  await check(
    'editing plain component Fast Refreshes, state preserved',
    async () => {
      await Bun.write(
        counterFile,
        originalCounter.replace('HMR counter:', 'HMR counter (edited):'),
      )
      await waitText(page, 'HMR counter (edited): 2')
      await markerAlive(page)
    },
  )

  await check('adding a route file does not reload the page', async () => {
    await Bun.write(
      probeRoute,
      `import { createFileRoute } from '@tanstack/react-router'\n\nexport const Route = createFileRoute('/_app/hmr-probe')({\n  component: () => <div>HMR probe route</div>,\n})\n`,
    )
    // Give the watcher + generator + HMR propagation a moment, then
    // navigate client-side (pushState + popstate, no reload).
    await Bun.sleep(2500)
    await page.evaluate(() => {
      history.pushState(null, '', '/hmr-probe')
      dispatchEvent(new PopStateEvent('popstate'))
    })
    await waitText(page, 'HMR probe route')
    await markerAlive(page)
  })

  await check('no page errors during HMR', async () => {
    assert(errors.length === 0, errors.join('; '))
  })
} finally {
  await Bun.write(indexRoute, originalIndex)
  await Bun.write(counterFile, originalCounter)
  await Bun.$`rm -f ${probeRoute}`.quiet()
  // Let the watcher regenerate routeTree.gen.ts without the probe.
  await Bun.sleep(2000)
  await browser.close()
  server.kill()
}

console.log(`\nHMR E2E: ${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
