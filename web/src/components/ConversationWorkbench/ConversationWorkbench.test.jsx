import { useLazyQuery } from '@apollo/client'

import { fireEvent, render, screen, waitFor } from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import ConversationWorkbench from './ConversationWorkbench'

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => <pre>{content}</pre>,
}))

jest.mock('@apollo/client', () => {
  const actual = jest.requireActual('@apollo/client')
  return {
    ...actual,
    useLazyQuery: jest.fn(),
  }
})

jest.mock('@cedarjs/web', () => {
  const actual = jest.requireActual('@cedarjs/web')
  return {
    ...actual,
    useQuery: jest.fn(),
    useMutation: jest.fn(),
  }
})

describe('ConversationWorkbench', () => {
  beforeEach(() => {
    useLazyQuery.mockReturnValue([
      jest.fn(() => Promise.resolve({ data: { projectDirectoryEntries: [] } })),
    ])
    useMutation.mockReturnValue([jest.fn(), { loading: false }])
    useQuery.mockImplementation((query) => {
      const src = query?.loc?.source?.body || ''
      if (src.includes('projectDirectoryEntries')) {
        return {
          data: {
            projectDirectoryEntries: [
              {
                name: 'index.ts',
                path: 'src/index.ts',
                kind: 'file',
                size: 120,
                gitStatus: 'M',
                sensitive: false,
              },
            ],
          },
          loading: false,
          error: undefined,
          refetch: jest.fn(),
        }
      }
      if (src.includes('projectContentSearch')) {
        return {
          data: {
            projectContentSearch: [
              {
                path: 'src/index.ts',
                name: 'index.ts',
                line: 2,
                text: 'export const ok = true',
              },
            ],
          },
          loading: false,
          error: undefined,
        }
      }
      if (src.includes('projectFileContent')) {
        return {
          data: {
            projectFileContent: {
              path: 'src/index.ts',
              name: 'index.ts',
              absolutePath: '/repo/src/index.ts',
              language: 'ts',
              size: 120,
              lineCount: 2,
              content: '// line 1\nexport const ok = true',
              truncated: false,
              binary: false,
            },
          },
          loading: false,
          error: undefined,
        }
      }
      if (src.includes('projectGitStatus')) {
        return {
          data: {
            projectGitStatus: {
              valid: true,
              branch: 'main',
              ahead: 1,
              behind: 0,
              error: null,
              files: [
                {
                  path: 'src/index.ts',
                  indexStatus: ' ',
                  worktreeStatus: 'M',
                  staged: false,
                  untracked: false,
                },
              ],
              commits: [],
            },
          },
          loading: false,
          error: undefined,
          refetch: jest.fn(),
        }
      }
      return {
        data: {},
        loading: false,
        error: undefined,
        refetch: jest.fn(),
      }
    })
  })

  it('switches tabs and handles Cmd+\\ toggle shortcut', () => {
    const onTabChange = jest.fn()
    const onToggleOpen = jest.fn()

    render(
      <ConversationWorkbench
        open
        activeTab="overview"
        onTabChange={onTabChange}
        onToggleOpen={onToggleOpen}
        overviewSlot={<div>概览内容</div>}
        gitChangedCount={3}
      />
    )

    expect(screen.getByText('概览内容')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /Git/ }))
    expect(onTabChange).toHaveBeenCalledWith('git')

    fireEvent.keyDown(window, { key: '\\', metaKey: true })
    expect(onToggleOpen).toHaveBeenCalledTimes(1)
  })

  it('previews file and inserts it into chat from Files tab', () => {
    const onInsertFile = jest.fn()
    render(
      <ConversationWorkbench
        open
        activeTab="files"
        onTabChange={jest.fn()}
        onInsertFile={onInsertFile}
      />
    )

    fireEvent.click(screen.getByText('index.ts'))
    fireEvent.click(screen.getByRole('button', { name: '引用文件' }))
    expect(onInsertFile).toHaveBeenCalledWith({
      name: 'index.ts',
      path: '/repo/src/index.ts',
    })
  })

  it('supports content search mode and citing selected code lines', async () => {
    const onSendPromptToChat = jest.fn()
    render(
      <ConversationWorkbench
        open
        activeTab="files"
        onTabChange={jest.fn()}
        onSendPromptToChat={onSendPromptToChat}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '搜代码' }))
    const input = screen.getByRole('textbox', { name: '搜索代码内容' })
    fireEvent.change(input, { target: { value: 'export' } })

    const hit = await screen.findByText('export const ok = true')
    fireEvent.click(hit)

    const citeBtn = await screen.findByRole('button', { name: '引用 L2' })
    fireEvent.click(citeBtn)
    expect(onSendPromptToChat).toHaveBeenCalledWith(
      expect.stringContaining('src/index.ts:L2')
    )
  })

  it('handles keyboard shortcuts Cmd+Shift+F and Alt+5', () => {
    const onTabChange = jest.fn()
    render(
      <ConversationWorkbench
        open
        activeTab="overview"
        onTabChange={onTabChange}
      />
    )

    fireEvent.keyDown(window, { key: 'f', metaKey: true, shiftKey: true })
    expect(onTabChange).toHaveBeenCalledWith('files')

    fireEvent.keyDown(window, { key: '5', altKey: true })
    expect(onTabChange).toHaveBeenCalledWith('terminal')
  })

  it('allows staging and confirmed local commit without pushing', async () => {
    const stageMock = jest.fn(() => Promise.resolve({ data: {} }))
    const commitMock = jest.fn(() =>
      Promise.resolve({
        data: {
          commitWorkbenchChanges: {
            hash: 'abcdef1234567',
            shortHash: 'abcdef1',
            summary: '已本地提交 1 个文件（abcdef1），未自动推送。',
          },
        },
      })
    )
    useMutation.mockImplementation((mut) => {
      const src = mut?.loc?.source?.body || ''
      if (src.includes('stageWorkbenchFiles'))
        return [stageMock, { loading: false }]
      if (src.includes('commitWorkbenchChanges'))
        return [commitMock, { loading: false }]
      return [jest.fn(), { loading: false }]
    })
    useQuery.mockImplementation((query) => {
      const src = query?.loc?.source?.body || ''
      if (src.includes('projectGitStatus')) {
        return {
          data: {
            projectGitStatus: {
              valid: true,
              branch: 'main',
              ahead: 0,
              behind: 0,
              error: null,
              files: [
                {
                  path: 'src/index.ts',
                  indexStatus: 'M',
                  worktreeStatus: ' ',
                  staged: true,
                  untracked: false,
                },
              ],
              commits: [],
            },
          },
          loading: false,
          error: undefined,
          refetch: jest.fn(),
        }
      }
      return { data: {}, loading: false, error: undefined, refetch: jest.fn() }
    })

    render(
      <ConversationWorkbench open activeTab="git" onTabChange={jest.fn()} />
    )

    const msgInput = screen.getByRole('textbox', { name: '本地提交说明' })
    fireEvent.change(msgInput, { target: { value: 'feat: update index' } })
    fireEvent.click(
      screen.getByRole('button', { name: /本地提交（1 个文件）/ })
    )
    fireEvent.click(screen.getByRole('button', { name: '确认仅本地提交' }))

    await waitFor(() => {
      expect(commitMock).toHaveBeenCalledWith({
        variables: expect.objectContaining({ message: 'feat: update index' }),
      })
    })
    expect(screen.getByText(/未自动推送/)).toBeInTheDocument()
  })

  it('triggers Agent code review prompt from Git tab', () => {
    const onSendPromptToChat = jest.fn()
    render(
      <ConversationWorkbench
        open
        activeTab="git"
        onTabChange={jest.fn()}
        onSendPromptToChat={onSendPromptToChat}
      />
    )

    expect(screen.getByText('main')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '让 Agent 审查变更' }))
    expect(onSendPromptToChat).toHaveBeenCalledWith(
      expect.stringContaining('src/index.ts')
    )
  })

  it('handles confirmation flow and sends error output to Agent in Terminal tab', async () => {
    const runMock = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          runWorkbenchCommand: {
            status: 'NEEDS_CONFIRMATION',
            riskLevel: 'MUTATING',
            reason: '可能触发修改',
            command: 'yarn test',
            cwd: '/repo',
            exitCode: null,
            stdout: '',
            stderr: '',
            durationMs: 0,
            truncated: false,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          runWorkbenchCommand: {
            status: 'EXECUTED',
            riskLevel: 'MUTATING',
            reason: 'ok',
            command: 'yarn test',
            cwd: '/repo',
            exitCode: 1,
            stdout: '',
            stderr: 'AssertionError: failed',
            durationMs: 120,
            truncated: false,
          },
        },
      })
    useMutation.mockReturnValue([runMock, { loading: false }])
    const onSendPromptToChat = jest.fn()

    render(
      <ConversationWorkbench
        open
        activeTab="terminal"
        onTabChange={jest.fn()}
        onSendPromptToChat={onSendPromptToChat}
      />
    )

    const input = screen.getByRole('textbox', { name: '输入终端命令' })
    fireEvent.change(input, { target: { value: 'yarn test' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(await screen.findByText('需要确认执行变更命令')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '确认执行' }))

    await waitFor(() => {
      expect(screen.getByText('AssertionError: failed')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: '发给 Agent 排查' }))
    expect(onSendPromptToChat).toHaveBeenCalledWith(
      expect.stringContaining('AssertionError: failed')
    )
  })

  it('switches desktop/mobile viewport in Browser tab', () => {
    const onSendPromptToChat = jest.fn()
    render(
      <ConversationWorkbench
        open
        activeTab="browser"
        onTabChange={jest.fn()}
        onSendPromptToChat={onSendPromptToChat}
      />
    )

    const mobileBtn = screen.getByRole('button', { name: '移动视口' })
    fireEvent.click(mobileBtn)
    expect(mobileBtn).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: '引用 URL 到对话' }))
    expect(onSendPromptToChat).toHaveBeenCalledWith(
      expect.stringContaining('http://localhost:8910')
    )
  })

  it('silently refetches Git status when refreshNonce increments', () => {
    const gitRefetch = jest.fn()
    useQuery.mockImplementation((query) => {
      const src = query?.loc?.source?.body || ''
      if (src.includes('projectGitStatus')) {
        return {
          data: {
            projectGitStatus: {
              valid: true,
              branch: 'main',
              ahead: 0,
              behind: 0,
              error: null,
              files: [],
              commits: [],
            },
          },
          loading: false,
          error: undefined,
          refetch: gitRefetch,
        }
      }
      return { data: {}, loading: false, error: undefined, refetch: jest.fn() }
    })

    const { rerender } = render(
      <ConversationWorkbench
        open
        activeTab="git"
        refreshNonce={0}
        onTabChange={jest.fn()}
      />
    )
    expect(gitRefetch).not.toHaveBeenCalled()

    rerender(
      <ConversationWorkbench
        open
        activeTab="git"
        refreshNonce={1}
        onTabChange={jest.fn()}
      />
    )
    expect(gitRefetch).toHaveBeenCalledTimes(1)
  })

  it('warns when staging area is empty on commit message click and supports stage-all-and-generate', async () => {
    const onSendPromptToChat = jest.fn()
    const stageMock = jest.fn(() => Promise.resolve({ data: {} }))
    const gitRefetch = jest.fn(() =>
      Promise.resolve({
        data: {
          projectGitStatus: {
            files: [
              {
                path: 'src/index.ts',
                indexStatus: 'M',
                worktreeStatus: ' ',
                staged: true,
                untracked: false,
              },
            ],
          },
        },
      })
    )
    useMutation.mockImplementation((mut) => {
      const src = mut?.loc?.source?.body || ''
      if (src.includes('stageWorkbenchFiles')) {
        return [stageMock, { loading: false }]
      }
      return [jest.fn(), { loading: false }]
    })
    useQuery.mockImplementation((query) => {
      const src = query?.loc?.source?.body || ''
      if (src.includes('projectGitStatus')) {
        return {
          data: {
            projectGitStatus: {
              valid: true,
              branch: 'main',
              ahead: 0,
              behind: 0,
              error: null,
              files: [
                {
                  path: 'src/index.ts',
                  indexStatus: ' ',
                  worktreeStatus: 'M',
                  staged: false,
                  untracked: false,
                },
              ],
              commits: [],
            },
          },
          loading: false,
          error: undefined,
          refetch: gitRefetch,
        }
      }
      return { data: {}, loading: false, error: undefined, refetch: jest.fn() }
    })

    render(
      <ConversationWorkbench
        open
        activeTab="git"
        onTabChange={jest.fn()}
        onSendPromptToChat={onSendPromptToChat}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '生成提交说明' }))
    expect(onSendPromptToChat).not.toHaveBeenCalled()
    expect(
      screen.getByText(/暂存区为空：git-commit-message/)
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '全部暂存并生成' }))
    await waitFor(() => {
      expect(stageMock).toHaveBeenCalledWith({
        variables: expect.objectContaining({ filePaths: [], unstage: false }),
      })
      expect(onSendPromptToChat).toHaveBeenCalledWith(
        expect.stringMatching(
          /git-commit-message[\s\S]*git diff --cached[\s\S]*src\/index\.ts/
        )
      )
    })
  })

  it('invokes git-commit-message skill directly when staged files exist', () => {
    const onSendPromptToChat = jest.fn()
    useQuery.mockImplementation((query) => {
      const src = query?.loc?.source?.body || ''
      if (src.includes('projectGitStatus')) {
        return {
          data: {
            projectGitStatus: {
              valid: true,
              branch: 'feat/fix-commit',
              ahead: 0,
              behind: 0,
              error: null,
              files: [
                {
                  path: 'web/src/app.jsx',
                  indexStatus: 'M',
                  worktreeStatus: ' ',
                  staged: true,
                  untracked: false,
                },
              ],
              commits: [],
            },
          },
          loading: false,
          error: undefined,
          refetch: jest.fn(),
        }
      }
      return { data: {}, loading: false, error: undefined, refetch: jest.fn() }
    })

    render(
      <ConversationWorkbench
        open
        activeTab="git"
        onTabChange={jest.fn()}
        onSendPromptToChat={onSendPromptToChat}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '生成提交说明' }))
    expect(onSendPromptToChat).toHaveBeenCalledWith(
      expect.stringMatching(
        /git-commit-message[\s\S]*feat\/fix-commit[\s\S]*git diff --cached[\s\S]*web\/src\/app\.jsx/
      )
    )
  })
})
