import { useRef, useState } from 'react'

import {
  Check,
  Copy,
  MessageSquare,
  Play,
  ShieldAlert,
  Terminal,
  Trash2,
} from 'lucide-react'

import { useMutation } from '@cedarjs/web'

import { RUN_WORKBENCH_COMMAND_MUTATION } from './workbenchQueries'

const QUICK_COMMANDS = [
  'git status',
  'git diff --stat',
  'ls -la',
  'node scripts/verify-smoke.mjs',
]

const WorkbenchTerminalTab = ({
  projectId,
  projectKey,
  onSendPromptToChat,
}) => {
  const [commandInput, setCommandInput] = useState('')
  const [history, setHistory] = useState([])
  const [historyCursor, setHistoryCursor] = useState(-1)
  const [entries, setEntries] = useState([])
  const [pendingConfirm, setPendingConfirm] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const seqRef = useRef(0)

  const [runCommandMutation, { loading: running }] = useMutation(
    RUN_WORKBENCH_COMMAND_MUTATION
  )

  const execute = async (rawCmd, confirmed = false) => {
    const cmd = String(rawCmd || '').trim()
    if (!cmd || running) return

    try {
      const result = await runCommandMutation({
        variables: {
          projectId: projectId || undefined,
          projectKey: projectKey || undefined,
          command: cmd,
          confirmed,
        },
      })
      const payload = result.data?.runWorkbenchCommand
      if (!payload) return

      if (payload.status === 'NEEDS_CONFIRMATION') {
        setPendingConfirm({
          command: cmd,
          reason: payload.reason,
        })
        return
      }

      setPendingConfirm(null)
      setHistory((prev) =>
        [cmd, ...prev.filter((item) => item !== cmd)].slice(0, 30)
      )
      setHistoryCursor(-1)
      seqRef.current += 1
      const id = `cmd-${seqRef.current}`
      setEntries((prev) => [...prev, { id, ...payload }])
      if (!confirmed) setCommandInput('')
    } catch (err) {
      seqRef.current += 1
      setEntries((prev) => [
        ...prev,
        {
          id: `cmd-${seqRef.current}`,
          status: 'EXECUTED',
          riskLevel: 'MUTATING',
          command: cmd,
          exitCode: 1,
          stdout: '',
          stderr: err instanceof Error ? err.message : '命令执行失败',
          durationMs: 0,
          truncated: false,
        },
      ])
    }
  }

  const handleCopy = (id, entry) => {
    const text = [entry.stdout, entry.stderr].filter(Boolean).join('\n')
    if (!text) return
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedId(id)
    setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current))
    }, 1500)
  }

  const handleSendToAgent = (entry) => {
    if (!onSendPromptToChat) return
    const combined = [entry.stdout, entry.stderr]
      .filter(Boolean)
      .join('\n')
      .slice(-2400)
    onSendPromptToChat(
      `我在工作台终端运行了 \`${entry.command}\`（退出码 ${entry.exitCode ?? '未知'}），请帮我分析输出并给出修复建议：\n\n\`\`\`\n${combined}\n\`\`\``
    )
  }

  return (
    <div className="wb-tab-panel">
      <div className="wb-quick-row">
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            className="wb-chip-btn is-mono"
            disabled={running}
            onClick={() => void execute(cmd, false)}
          >
            {cmd}
          </button>
        ))}
        {entries.length > 0 && (
          <button
            type="button"
            className="wb-icon-btn"
            style={{ marginLeft: 'auto' }}
            aria-label="清空终端记录"
            title="清空终端记录"
            onClick={() => setEntries([])}
          >
            <Trash2 size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {pendingConfirm && (
        <div className="wb-confirm-bar">
          <div className="wb-confirm-head">
            <ShieldAlert size={13} aria-hidden="true" />
            <span>需要确认执行变更命令</span>
          </div>
          <code className="wb-confirm-cmd">{pendingConfirm.command}</code>
          <p>{pendingConfirm.reason}</p>
          <div className="wb-confirm-actions">
            <button
              type="button"
              className="wb-chip-btn is-primary"
              disabled={running}
              onClick={() => void execute(pendingConfirm.command, true)}
            >
              确认执行
            </button>
            <button
              type="button"
              className="wb-chip-btn"
              onClick={() => setPendingConfirm(null)}
            >
              取消
            </button>
          </div>
        </div>
      )}

      <div className="wb-terminal-output">
        {entries.length === 0 ? (
          <div className="wb-empty">
            <Terminal size={16} aria-hidden="true" />
            <span>
              受控命令台：只读诊断直接运行，变更命令需二次确认，高危命令自动拦截。
            </span>
          </div>
        ) : (
          entries.map((entry) => {
            const output = [entry.stdout, entry.stderr]
              .filter(Boolean)
              .join('\n')
            const isBlocked = entry.status === 'BLOCKED'
            const isOk = !isBlocked && entry.exitCode === 0
            const copied = copiedId === entry.id

            return (
              <div
                key={entry.id}
                className={`wb-term-entry${isBlocked ? ' is-blocked' : ''}`}
              >
                <div className="wb-term-head">
                  <code>$ {entry.command}</code>
                  <span
                    className={`wb-term-badge${isBlocked ? ' is-err' : isOk ? ' is-ok' : ' is-err'}`}
                  >
                    {isBlocked
                      ? '已拦截'
                      : entry.status === 'TIMEOUT'
                        ? '超时'
                        : `exit ${entry.exitCode ?? '-'}`}
                  </span>
                  {!isBlocked && (
                    <span className="wb-term-time">{entry.durationMs}ms</span>
                  )}
                </div>
                {isBlocked ? (
                  <div className="wb-term-blocked-msg">{entry.reason}</div>
                ) : (
                  <>
                    {entry.stdout && (
                      <pre className="wb-term-pre">{entry.stdout}</pre>
                    )}
                    {entry.stderr && (
                      <pre className="wb-term-pre is-stderr">
                        {entry.stderr}
                      </pre>
                    )}
                    {!entry.stdout && !entry.stderr && (
                      <div className="wb-term-empty">（无输出）</div>
                    )}
                    {entry.truncated && (
                      <div className="wb-notice">
                        输出已截断（最多 160KB）。
                      </div>
                    )}
                  </>
                )}
                {output && (
                  <div className="wb-term-actions">
                    <button
                      type="button"
                      className="wb-chip-btn"
                      onClick={() => handleCopy(entry.id, entry)}
                    >
                      {copied ? (
                        <Check size={11} aria-hidden="true" />
                      ) : (
                        <Copy size={11} aria-hidden="true" />
                      )}
                      <span>{copied ? '已复制' : '复制'}</span>
                    </button>
                    {onSendPromptToChat && (
                      <button
                        type="button"
                        className="wb-chip-btn"
                        onClick={() => handleSendToAgent(entry)}
                      >
                        <MessageSquare size={11} aria-hidden="true" />
                        <span>发给 Agent 排查</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      <div className="wb-term-composer">
        <span className="wb-term-prompt" aria-hidden="true">
          $
        </span>
        <input
          type="text"
          aria-label="输入终端命令"
          placeholder="输入命令…（Enter 执行，↑/↓ 历史）"
          value={commandInput}
          disabled={running}
          onChange={(event) => setCommandInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              void execute(commandInput, false)
            } else if (event.key === 'ArrowUp' && history.length > 0) {
              event.preventDefault()
              const next = Math.min(historyCursor + 1, history.length - 1)
              setHistoryCursor(next)
              setCommandInput(history[next])
            } else if (event.key === 'ArrowDown') {
              event.preventDefault()
              if (historyCursor <= 0) {
                setHistoryCursor(-1)
                setCommandInput('')
              } else {
                const next = historyCursor - 1
                setHistoryCursor(next)
                setCommandInput(history[next])
              }
            }
          }}
        />
        <button
          type="button"
          className="wb-chip-btn is-primary"
          aria-label="执行命令"
          disabled={running || !commandInput.trim()}
          onClick={() => void execute(commandInput, false)}
        >
          <Play size={11} aria-hidden="true" />
          <span>{running ? '执行中' : '运行'}</span>
        </button>
      </div>
    </div>
  )
}

export default WorkbenchTerminalTab
