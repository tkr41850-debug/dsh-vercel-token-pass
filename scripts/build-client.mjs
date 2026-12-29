import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

// DSH loads the browser artifact as a pre-built module-loader factory. It is
// authored without JSX so the build is a deterministic copy beside tsdown's
// Host output; lib/clean by tsdown always precedes this script.
mkdirSync('lib', { recursive: true })
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const source = readFileSync('src/client.js', 'utf8')
writeFileSync('lib/client.js', source.replaceAll('__DSH_PLUGIN_VERSION__', pkg.version))
