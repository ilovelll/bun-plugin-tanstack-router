import path from 'node:path'
import { tanstackRouter } from 'bun-plugin-tanstack-router'

const root = import.meta.dir

export async function buildOnce(withPlugin = true): Promise<void> {
  const result = await Bun.build({
    entrypoints: [path.join(root, 'src/main.tsx')],
    outdir: path.join(root, 'dist'),
    target: 'browser',
    splitting: true,
    plugins: withPlugin
      ? [
          tanstackRouter({
            root,
            routesDirectory: './src/routes',
            generatedRouteTree: './src/routeTree.gen.ts',
            autoCodeSplitting: true,
          }),
        ]
      : [],
  })

  if (!result.success) {
    for (const log of result.logs) console.error(log)
    throw new Error('Example build failed')
  }

  await Bun.write(
    path.join(root, 'dist/index.html'),
    Bun.file(path.join(root, 'index.html')),
  )
  console.log(`Built ${result.outputs.length} file(s) to examples/basic/dist`)
}

if (import.meta.main) {
  await buildOnce()
}
