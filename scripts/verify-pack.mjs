import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const raw = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { encoding: 'utf8' })
const parsed = JSON.parse(raw)
const pack = Array.isArray(parsed) ? parsed[0] : Object.values(parsed)[0]
const files = new Set((pack?.files ?? []).map((f) => f.path))
const required = [
  'package.json',
  'README.md',
  'LICENSE',
  'NOTICE',
  'cordis.patch.yml',
  'icon.svg',
  'lib/index.js',
  'lib/index.d.ts',
  'lib/client.js',
]
const missing = required.filter((path) => !files.has(path))
if (missing.length > 0) {
  console.error(`package is missing required files: ${missing.join(', ')}`)
  process.exit(1)
}
if ([...files].some((path) => path.includes('.map') || path.startsWith('src/') || path.startsWith('tests/'))) {
  console.error('package unexpectedly contains source maps, src/, or tests/')
  process.exit(1)
}
const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
console.log(`pack ok: ${manifest.name}@${manifest.version} (${files.size} files)`)
