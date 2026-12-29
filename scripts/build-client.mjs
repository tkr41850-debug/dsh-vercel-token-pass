import { copyFileSync, mkdirSync } from 'node:fs'

// DSH loads the browser artifact as a pre-built module-loader factory. It is
// authored without JSX so the build is a deterministic copy beside tsdown's
// Host output; lib/clean by tsdown always precedes this script.
mkdirSync('lib', { recursive: true })
copyFileSync('src/client.js', 'lib/client.js')
