// E2E tests for the full demo: build it with the plugin, serve the
// static output under the basepath (same artifact as GitHub Pages),
// then click through every reachable entry with a real Chromium.
//
// Run: bun run demo:e2e   (needs a Chromium; set CHROMIUM_PATH or
// install via `bunx playwright install chromium`)
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { chromium, type Page } from 'playwright-core'
import { BASEPATH, buildOnce } from '../build'

const root = path.join(import.meta.dir, '..')
const dist = path.join(root, 'dist')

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
    timeout: 8000,
  })
}
async function clickButton(page: Page, name: string) {
  await page.getByRole('button', { name, exact: false }).first().click()
}

await buildOnce(dist)
const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const url = new URL(request.url)
    const rel = url.pathname.startsWith(BASEPATH)
      ? url.pathname.slice(BASEPATH.length)
      : url.pathname
    const file = Bun.file(path.join(dist, rel))
    if (rel !== '/' && (await file.exists())) return new Response(file)
    return new Response(Bun.file(path.join(dist, 'index.html')), {
      headers: { 'content-type': 'text/html' },
    })
  },
})
const origin = `http://localhost:${server.port}${BASEPATH}`
console.log(`Serving demo at ${origin}/`)

const browser = await chromium.launch({
  executablePath: findChromium(),
  args: ['--no-sandbox'],
})

try {
  // ---- Scenario A: anonymous -> guard -> demo user ----
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await check('anonymous / redirects to /login?redirect=/', async () => {
    await page.goto(`${origin}/`)
    await waitText(page, 'Login')
    assert(page.url().includes('/login'), `url=${page.url()}`)
    assert(
      decodeURIComponent(page.url()).includes('redirect=/'),
      `url=${page.url()}`,
    )
  })

  await check(
    'header nav while anonymous: Posts/Admin/Settings all guard to login',
    async () => {
      for (const name of [
        'Posts',
        'Admin (permission)',
        'Settings (blocker)',
      ]) {
        await clickButton(page, name)
        await waitText(page, 'Sign in as demo user')
        assert(page.url().includes('/login'), `${name} url=${page.url()}`)
      }
    },
  )

  await check(
    'sign in as demo user returns to redirect target (home)',
    async () => {
      await page.goto(`${origin}/posts`)
      await waitText(page, 'Sign in as demo user')
      await clickButton(page, 'Sign in as demo user')
      await waitText(page, 'Posts')
      await waitText(page, 'Hello file routing')
      assert(page.url().includes('/posts'), `url=${page.url()}`)
    },
  )

  await check('home via header + Open posts button', async () => {
    await clickButton(page, 'Home')
    await waitText(page, 'Home (index route)')
    await clickButton(page, 'Open posts')
    await waitText(page, 'Hello file routing')
  })

  await check('posts tabs filter + search params', async () => {
    await clickButton(page, 'news')
    await page.waitForFunction(() => location.search.includes('tab=news'))
    await waitText(page, 'Hello file routing')
    assert(
      !(await page.content()).includes('Code splitting with Bun'),
      'guide post visible under news tab',
    )
    await clickButton(page, 'guide')
    await page.waitForFunction(() => location.search.includes('tab=guide'))
    await waitText(page, 'Code splitting with Bun')
    await clickButton(page, 'all')
    await page.waitForFunction(() => location.search.includes('tab=all'))
    await waitText(page, 'Search params with Zod')
  })

  await check('posts title filter input (q param, replace)', async () => {
    await page.getByPlaceholder('Filter by title').fill('guards')
    await page.waitForFunction(() => location.search.includes('q=guards'))
    await waitText(page, 'Guards and redirects')
    assert(
      !(await page.content()).includes('Hello file routing'),
      'non-matching post visible',
    )
    await page.getByPlaceholder('Filter by title').fill('zzz-no-match')
    await waitText(page, 'No posts match.')
    await page.getByPlaceholder('Filter by title').fill('')
    await waitText(page, 'Hello file routing')
  })

  await check(
    'post detail $id + Next post (remountDeps) + Back to list',
    async () => {
      await clickButton(page, 'Hello file routing')
      await waitText(page, 'Generated route tree, zero Vite.')
      assert(page.url().endsWith('/posts/1'), `url=${page.url()}`)
      const mounted1 = await page.evaluate(() => document.body.innerText)
      await clickButton(page, 'Next post')
      await waitText(page, 'Code splitting with Bun')
      assert(page.url().endsWith('/posts/2'), `url=${page.url()}`)
      assert(mounted1.includes('useParams id=1'), 'id=1 not shown')
      await clickButton(page, 'Back to list')
      await waitText(page, 'Hello file routing')
    },
  )

  await check(
    'post note useBlocker: cancel stays, confirm leaves',
    async () => {
      await clickButton(page, 'Hello file routing')
      await waitText(page, 'Generated route tree')
      await page
        .getByPlaceholder('Type a note, then try to leave (useBlocker)')
        .fill('draft')
      page.once('dialog', (d) => void d.dismiss())
      await clickButton(page, 'Back to list')
      await page.waitForTimeout(500)
      assert(page.url().endsWith('/posts/1'), `cancel left: ${page.url()}`)
      page.once('dialog', (d) => void d.accept())
      await clickButton(page, 'Back to list')
      await waitText(page, 'Hello file routing')
    },
  )

  await check('unknown post id shows errorComponent', async () => {
    await page.goto(`${origin}/posts/999`)
    await waitText(page, 'Could not load post')
    await clickButton(page, 'Posts')
    await waitText(page, 'Hello file routing')
  })

  await check('demo user Admin -> /forbidden, Back home works', async () => {
    await clickButton(page, 'Admin (permission)')
    await waitText(page, '403 Forbidden')
    assert(page.url().endsWith('/forbidden'), `url=${page.url()}`)
    await clickButton(page, 'Back home')
    await waitText(page, 'Home (index route)')
  })

  await check(
    'settings useBlocker: dirty cancel/confirm, Save clears dirty',
    async () => {
      await clickButton(page, 'Settings (blocker)')
      await waitText(page, 'Settings')
      await page.getByPlaceholder('Display name').fill('Dahong')
      page.once('dialog', (d) => void d.dismiss())
      await clickButton(page, 'Home')
      await page.waitForTimeout(500)
      assert(page.url().endsWith('/settings'), `cancel left: ${page.url()}`)
      await clickButton(page, 'Save')
      await clickButton(page, 'Home')
      await waitText(page, 'Home (index route)')
      // dirty again, confirm leaves
      await clickButton(page, 'Settings (blocker)')
      await waitText(page, 'Settings')
      await page.getByPlaceholder('Display name').fill('x')
      page.once('dialog', (d) => void d.accept())
      await clickButton(page, 'Posts')
      await waitText(page, 'Hello file routing')
    },
  )

  await check('signed-in /login bounces home', async () => {
    await page.goto(`${origin}/login`)
    await waitText(page, 'Home (index route)')
  })

  await check('404 notFoundComponent', async () => {
    await page.goto(`${origin}/no-such-route`)
    await waitText(page, '404')
    await clickButton(page, 'Home')
    await waitText(page, 'Home (index route)')
  })

  await check('logout -> login, guard active again', async () => {
    await clickButton(page, 'Logout (demo)')
    await waitText(page, 'Sign in as demo user')
    await page.goto(`${origin}/`)
    await waitText(page, 'Sign in as demo user')
    assert(page.url().includes('/login'), `url=${page.url()}`)
  })

  await check('no page errors during scenario A', async () => {
    assert(errors.length === 0, errors.join('; '))
  })
  await page.close()

  // ---- Scenario B: admin ----
  const admin = await browser.newPage()
  admin.setDefaultTimeout(10000)
  const adminErrors: string[] = []
  admin.on('pageerror', (e) => adminErrors.push(e.message))

  await check('admin sign-in reaches /admin via redirect', async () => {
    await admin.goto(`${origin}/admin`)
    await waitText(admin, 'Sign in as admin')
    await clickButton(admin, 'Sign in as admin')
    await waitText(admin, 'You have the admin permission')
    assert(admin.url().endsWith('/admin'), `url=${admin.url()}`)
  })

  await check(
    'admin header nav: Home/Posts/Settings/Admin + logout',
    async () => {
      await clickButton(admin, 'Home')
      await waitText(admin, 'Home (index route)')
      await clickButton(admin, 'Posts')
      await waitText(admin, 'Hello file routing')
      await clickButton(admin, 'Settings (blocker)')
      await waitText(admin, 'Settings')
      await clickButton(admin, 'Admin (permission)')
      await waitText(admin, 'You have the admin permission')
      await clickButton(admin, 'Logout (admin)')
      await waitText(admin, 'Sign in as admin')
    },
  )

  await check('no page errors during scenario B', async () => {
    assert(adminErrors.length === 0, adminErrors.join('; '))
  })
  await admin.close()

  // ---- Online smoke ----
  await check('online demo reachable (index + main.js)', async () => {
    const base = 'https://ilovelll.github.io/bun-plugin-tanstack-router'
    const index = await fetch(`${base}/`)
    assert(index.ok, `index ${index.status}`)
    const main = await fetch(`${base}/main.js`)
    assert(main.ok, `main.js ${main.status}`)
  })
} finally {
  await browser.close()
  server.stop(true)
}

console.log(`\nE2E: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
