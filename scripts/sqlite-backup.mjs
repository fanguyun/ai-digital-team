#!/usr/bin/env node

import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { resolveSqlitePath } from '../api/db/sqlite-path.cjs'

import { backup } from './sqlite-snapshot.mjs'

process.umask(0o077)
const source = resolveSqlitePath(process.env)
const configured = process.env.PDT_BACKUP_DIR?.trim()
const directory = configured
  ? path.resolve(configured)
  : path.join(path.dirname(source), 'backups')
if (!configured) await mkdir(directory, { recursive: true })
const keep = Number(process.env.PDT_BACKUP_KEEP || 5)
console.log(await backup(source, directory, keep))
