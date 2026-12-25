import path from 'node:path'
import { tanstackRouter } from 'bun-plugin-tanstack-router'

const root = import.meta.dir

// GitHub Pages project site path; also the router basepath.
export const BASEPATH = process.env.BASEPATH ?? '/bun-plugin-tanstack-router'

export async function buildOnce(
  outdir = path.join(root, 'dist'),
): Promise<void> {
  // Production build: no HMR boundary injection into route files.
  process.env.NODE_ENV = 'production'
  const result = await Bun.build({
    entrypoints: [path.join(root, 'src/main.tsx')],
    outdir,
    target: 'browser',
    splitting: true,
    define: {
      BASEPATH: JSON.stringify(BASEPATH),
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    plugins: [
      tanstackRouter({
        root,
        routesDirectory: './src/routes',
        generatedRouteTree: './src/routeTree.gen.ts',
        autoCodeSplitting: true,
      }),
    ],
  })

  if (!result.success) {
    for (const log of result.logs) console.error(log)
    throw new Error('Demo build failed')
  }

  const html = (
    await Bun.file(path.join(root, 'index.html')).text()
  ).replaceAll('__BASEPATH__', BASEPATH)
  await Bun.write(path.join(outdir, 'index.html'), html)
  // GitHub Pages SPA fallback: deep links serve 404.html, which boots the app.
  await Bun.write(path.join(outdir, '404.html'), html)
  console.log(`Built ${result.outputs.length} file(s) to ${outdir}`)
}

if (import.meta.main) {
  await buildOnce(process.argv[2] ? path.resolve(process.argv[2]) : undefined)
}
