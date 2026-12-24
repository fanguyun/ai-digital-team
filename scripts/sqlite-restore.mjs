#!/usr/bin/env node

import { verifyOrRestore } from './sqlite-snapshot.mjs'

const [command, file, destination] = process.argv.slice(2)
const snapshot = file || process.env.PDT_SNAPSHOT
if (
  !snapshot ||
  !['verify', 'restore'].includes(command) ||
  (command === 'restore' && !destination)
) {
  throw new Error(
    'Usage: sqlite-restore.mjs verify <snapshot> | restore <snapshot> <new file>'
  )
}
process.umask(0o077)
const result = await verifyOrRestore(
  snapshot,
  command === 'restore' ? destination : undefined
)
console.log(JSON.stringify(result, null, 2))
