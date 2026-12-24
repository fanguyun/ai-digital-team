const { defineConfig } = require('prisma/config')

module.exports = defineConfig({
  schema: 'db/schema.sqlite.prisma',
  migrations: {
    path: 'db/migrations-sqlite',
  },
  datasource: {
    url: process.env.PDT_SQLITE_URL || 'file:./pdt.sqlite',
  },
})
