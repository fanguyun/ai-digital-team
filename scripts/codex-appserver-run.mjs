#!/usr/bin/env node
/**
 * Non-interactive runner for Codex via official `codex app-server --listen stdio://`.
 * Writes threads with `source = 'vscode'` (persistent, non-ephemeral) so every Flock
 * task appears natively in Codex Desktop, while streaming `codex exec --json`-compatible
 * JSONL events to stdout for Flock's log parser and session discovery.
 */

import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

function emit(record) {
  process.stdout.write(`${JSON.stringify(record)}\n`)
}

function parseArgs(argv) {
  const options = {
    codexBin: 'codex',
    cwd: process.cwd(),
    sandbox: 'read-only',
    images: [],
    outputSchemaPath: null,
    outputFilePath: null,
    resumeThreadId: null,
    prompt: null,
  }

  let i = 0
  while (i < argv.length) {
    const arg = argv[i]
    if (arg === '--') {
      options.prompt = argv.slice(i + 1).join(' ')
      break
    }
    if (arg === '--codex-bin') {
      options.codexBin = argv[++i]
    } else if (arg === '--cwd') {
      options.cwd = argv[++i]
    } else if (arg === '--sandbox') {
      options.sandbox = argv[++i]
    } else if (arg === '-i' || arg === '--image') {
      options.images.push(argv[++i])
    } else if (arg === '--output-schema') {
      options.outputSchemaPath = argv[++i]
    } else if (arg === '--output-file') {
      options.outputFilePath = argv[++i]
    } else if (arg === '--resume-thread') {
      options.resumeThreadId = argv[++i]
    } else if (arg === '--prompt') {
      options.prompt = argv[++i]
    } else if (i === argv.length - 1 && options.prompt === null) {
      options.prompt = arg
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
    i += 1
  }

  if (!options.codexBin) {
    throw new Error('Missing --codex-bin')
  }
  if (!options.cwd) {
    throw new Error('Missing --cwd')
  }
  if (options.sandbox !== 'read-only' && options.sandbox !== 'workspace-write') {
    throw new Error(`Unsupported --sandbox value: ${options.sandbox}`)
  }
  if (typeof options.prompt !== 'string' || !options.prompt.length) {
    throw new Error('Missing prompt')
  }
  return options
}

function readOutputSchema(schemaPath) {
  if (!schemaPath) return undefined
  const raw = readFileSync(schemaPath, 'utf8')
  const parsed = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Output schema must be a JSON object')
  }
  return parsed
}

function writeResultFile(filePath, content) {
  if (!filePath) return
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, content || '', 'utf8')
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const outputSchema = readOutputSchema(options.outputSchemaPath)

  const child = spawn(
    options.codexBin,
    ['app-server', '--listen', 'stdio://'],
    {
      cwd: options.cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    }
  )

  let stderrTail = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => {
    stderrTail = (stderrTail + chunk).slice(-4000)
  })

  let finished = false
  let nextId = 1
  const pending = new Map()
  const emittedItemIds = new Set()
  let lastAgentText = ''
  let latestUsage = null
  let activeThreadId = null

  const send = (payload) => {
    if (!child.stdin.destroyed && child.stdin.writable) {
      child.stdin.write(`${JSON.stringify(payload)}\n`)
    }
  }

  const request = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject, method })
      send({ jsonrpc: '2.0', id, method, params })
    })

  const notify = (method, params = {}) => {
    send({ jsonrpc: '2.0', method, params })
  }

  const terminateChild = () => {
    if (child.exitCode === null && !child.killed) {
      try {
        child.kill('SIGTERM')
      } catch {
        // ignore if already gone
      }
    }
  }

  const finish = (code) => {
    if (finished) return
    finished = true
    for (const waiter of pending.values()) {
      waiter.reject(new Error('Runner closed'))
    }
    pending.clear()
    try {
      child.stdin.end()
    } catch {
      // ignore
    }
    terminateChild()
    process.exit(code)
  }

  const emitAgentMessage = (item) => {
    if (!item || item.type !== 'agentMessage' || typeof item.text !== 'string') {
      return
    }
    const id = typeof item.id === 'string' && item.id ? item.id : null
    if (id && emittedItemIds.has(id)) return
    if (id) emittedItemIds.add(id)
    if (item.text.trim()) {
      lastAgentText = item.text
    }
    emit({
      type: 'item.completed',
      item: {
        ...(id ? { id } : {}),
        type: 'agent_message',
        text: item.text,
      },
    })
  }

  const onSignal = (signal) => {
    if (finished) return
    process.stderr.write(`codex-appserver-run received ${signal}\n`)
    emit({ type: 'turn.failed', message: `Interrupted by ${signal}` })
    finish(143)
  }

  process.on('SIGTERM', () => onSignal('SIGTERM'))
  process.on('SIGINT', () => onSignal('SIGINT'))

  child.on('error', (err) => {
    if (finished) return
    emit({ type: 'turn.failed', message: err.message || String(err) })
    finish(1)
  })

  child.on('close', (code) => {
    if (finished) return
    const detail = stderrTail.trim()
    emit({
      type: 'turn.failed',
      message:
        detail ||
        `codex app-server exited unexpectedly (code ${code ?? 'null'})`,
    })
    finish(typeof code === 'number' && code !== 0 ? code : 1)
  })

  const rl = readline.createInterface({
    input: child.stdout,
    crlfDelay: Infinity,
  })

  rl.on('line', (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    let msg
    try {
      msg = JSON.parse(trimmed)
    } catch {
      return
    }
    if (!msg || typeof msg !== 'object') return

    // Response to our request
    if (msg.id !== undefined && msg.method === undefined) {
      const waiter = pending.get(msg.id)
      if (!waiter) return
      pending.delete(msg.id)
      if (msg.error) {
        const message =
          (typeof msg.error?.message === 'string' && msg.error.message) ||
          JSON.stringify(msg.error)
        waiter.reject(new Error(`${waiter.method} failed: ${message}`))
      } else {
        waiter.resolve(msg.result)
      }
      return
    }

    // Server-initiated request: reject cleanly so the app-server never stalls
    if (msg.id !== undefined && typeof msg.method === 'string') {
      send({
        jsonrpc: '2.0',
        id: msg.id,
        error: {
          code: -32601,
          message: 'Non-interactive runner does not support interactive requests',
        },
      })
      return
    }

    // Server notification
    const { method, params = {} } = msg
    if (method === 'item/completed') {
      if (!activeThreadId || !params.threadId || params.threadId === activeThreadId) {
        emitAgentMessage(params.item)
      }
      return
    }

    if (method === 'thread/tokenUsage/updated') {
      const total = params.tokenUsage?.total
      if (total && typeof total === 'object') {
        latestUsage = total
      }
      return
    }

    if (method === 'error') {
      if (!params.willRetry) {
        emit({
          type: 'error',
          message: params.error?.message || 'Codex app-server error',
        })
      }
      return
    }

    if (method === 'turn/completed') {
      if (activeThreadId && params.threadId && params.threadId !== activeThreadId) {
        return
      }
      const turn = params.turn || {}
      if (Array.isArray(turn.items)) {
        for (const item of turn.items) {
          emitAgentMessage(item)
        }
      }
      if (turn.status === 'completed') {
        try {
          writeResultFile(options.outputFilePath, lastAgentText)
        } catch (err) {
          emit({
            type: 'turn.failed',
            message: `Failed to write output file: ${err.message || err}`,
          })
          finish(1)
          return
        }
        const usagePayload =
          latestUsage &&
          (typeof latestUsage.inputTokens === 'number' ||
            typeof latestUsage.outputTokens === 'number')
            ? {
                input_tokens: latestUsage.inputTokens,
                output_tokens: latestUsage.outputTokens,
                ...(typeof latestUsage.cachedInputTokens === 'number'
                  ? { cached_input_tokens: latestUsage.cachedInputTokens }
                  : {}),
              }
            : undefined
        emit({
          type: 'turn.completed',
          ...(usagePayload ? { usage: usagePayload } : {}),
        })
        finish(0)
      } else {
        const message =
          turn.error?.message || `Turn ${turn.status || 'failed'}`
        emit({ type: 'turn.failed', message })
        finish(1)
      }
    }
  })

  try {
    await request('initialize', {
      clientInfo: {
        name: 'flock',
        title: 'Flock',
        version: '0.1.24',
      },
    })
    notify('initialized', {})

    let startResult = null
    if (options.resumeThreadId) {
      try {
        startResult = await request('thread/resume', {
          threadId: options.resumeThreadId,
          cwd: options.cwd,
          sandbox: options.sandbox,
          approvalPolicy: 'never',
        })
      } catch (resumeErr) {
        process.stderr.write(
          `codex-appserver-run: fallback to thread/start (${resumeErr.message || resumeErr})\n`
        )
      }
    }
    if (!startResult) {
      startResult = await request('thread/start', {
        cwd: options.cwd,
        sandbox: options.sandbox,
        approvalPolicy: 'never',
        ephemeral: false,
      })
    }

    const threadId =
      startResult?.thread?.id ||
      startResult?.threadId ||
      null
    if (!threadId) {
      throw new Error('thread/start returned no threadId')
    }
    activeThreadId = threadId
    emit({ type: 'thread.started', thread_id: threadId })

    const input = [
      { type: 'text', text: options.prompt },
      ...options.images.map((imagePath) => ({
        type: 'localImage',
        path: imagePath,
      })),
    ]

    await request('turn/start', {
      threadId,
      input,
      cwd: options.cwd,
      approvalPolicy: 'never',
      ...(outputSchema ? { outputSchema } : {}),
    })
  } catch (err) {
    if (!finished) {
      emit({ type: 'turn.failed', message: err.message || String(err) })
      finish(1)
    }
  }
}

main().catch((err) => {
  emit({ type: 'turn.failed', message: err.message || String(err) })
  process.exit(1)
})
