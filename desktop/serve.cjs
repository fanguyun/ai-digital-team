'use strict'

const { handler } = require('@cedarjs/api-server/bothCliConfigHandler')

process.once('disconnect', () => process.exit(0))
process.umask(0o077)
handler({
  apiHost: '127.0.0.1',
  webHost: '127.0.0.1',
  apiPort: Number(process.argv[2]),
  webPort: Number(process.argv[3]),
  apiRootPath: '/',
}).catch((error) => {
  console.error(error.message)
  process.exit(1)
})
