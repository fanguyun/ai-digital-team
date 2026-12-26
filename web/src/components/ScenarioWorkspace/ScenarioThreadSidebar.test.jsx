import { fireEvent, render, screen } from '@cedarjs/testing/web'

import ScenarioThreadSidebar from './ScenarioThreadSidebar'

const buildThreads = (prefix, count, projectId = null) =>
  Array.from({ length: count }, (_, idx) => ({
    threadKey: projectId
      ? `project:${projectId}:t-${idx + 1}`
      : `thread:t-${idx + 1}`,
    title: `${prefix}线程 ${idx + 1}`,
    projectId,
    lastMessagePreview: `摘要 ${idx + 1}`,
    lastActivityAt: new Date(
      Date.UTC(2026, 11, 26, 1, count - idx, 0)
    ).toISOString(),
    activeTaskCount: 0,
    messageCount: 2,
  }))

describe('ScenarioThreadSidebar', () => {
  it('shows latest 5 threads per project and expands on 查看更多 click', () => {
    const onCreateThread = jest.fn()
    const onSelectThread = jest.fn()

    render(
      <ScenarioThreadSidebar
        activeThreadKey="project:p1:t-1"
        onSelectThread={onSelectThread}
        onCreateThread={onCreateThread}
        scenarios={[]}
        standaloneThreads={buildThreads('独立', 6, null)}
        projectThreads={[
          {
            projectId: 'p1',
            projectKey: 'digital-team',
            projectName: '个人数字团队',
            defaultBranch: 'main',
            gitValid: true,
            threadKey: 'project:p1',
            activeTaskCount: 0,
            threads: buildThreads('项目', 7, 'p1'),
          },
        ]}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
      />
    )

    // Standalone shows 5 + 查看更多（还有 1 个）
    expect(screen.getByText('独立线程 1')).toBeInTheDocument()
    expect(screen.getByText('独立线程 5')).toBeInTheDocument()
    expect(screen.queryByText('独立线程 6')).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: '查看更多（还有 1 个）' })
    )
    expect(screen.getByText('独立线程 6')).toBeInTheDocument()

    // Project shows 5 + 查看更多（还有 2 个）
    expect(screen.getByText('项目线程 1')).toBeInTheDocument()
    expect(screen.getByText('项目线程 5')).toBeInTheDocument()
    expect(screen.queryByText('项目线程 6')).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: '查看更多（还有 2 个）' })
    )
    expect(screen.getByText('项目线程 7')).toBeInTheDocument()

    // Creating standalone and project-scoped threads
    fireEvent.click(screen.getByRole('button', { name: '新开无项目线程' }))
    expect(onCreateThread).toHaveBeenCalledWith(null)

    fireEvent.click(
      screen.getByRole('button', { name: '在 个人数字团队 下新开线程' })
    )
    expect(onCreateThread).toHaveBeenCalledWith('p1')

    // Selecting a thread
    fireEvent.click(screen.getByText('项目线程 2'))
    expect(onSelectThread).toHaveBeenCalledWith('project:p1:t-2')
  })

  it('filters threads across groups by search query', () => {
    render(
      <ScenarioThreadSidebar
        activeThreadKey=""
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        scenarios={[]}
        standaloneThreads={[
          {
            threadKey: 'thread:a',
            title: '排查 Redis 超时',
            projectId: null,
            activeTaskCount: 0,
            messageCount: 1,
          },
          {
            threadKey: 'thread:b',
            title: '整理周报',
            projectId: null,
            activeTaskCount: 0,
            messageCount: 1,
          },
        ]}
        projectThreads={[]}
        draftThreads={[]}
        searchQuery="Redis"
        onSearchChange={jest.fn()}
      />
    )

    expect(screen.getByText('排查 Redis 超时')).toBeInTheDocument()
    expect(screen.queryByText('整理周报')).not.toBeInTheDocument()
  })

  it('supports pinning, inline renaming, and hides delete for local-run threads', () => {
    const onTogglePinThread = jest.fn()
    const onRenameThread = jest.fn()
    const onDeleteThread = jest.fn()

    render(
      <ScenarioThreadSidebar
        activeThreadKey=""
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        onDeleteThread={onDeleteThread}
        onTogglePinThread={onTogglePinThread}
        onRenameThread={onRenameThread}
        scenarios={[]}
        standaloneThreads={[
          {
            threadKey: 'run:r1',
            title: 'Codex 本地会话',
            source: 'local-run',
            platform: 'codex',
            runId: 'r1',
            projectId: null,
            activeTaskCount: 0,
            messageCount: 3,
          },
          {
            threadKey: 'thread:s1',
            title: '工作台线程',
            source: 'scenario',
            projectId: null,
            activeTaskCount: 0,
            messageCount: 1,
          },
        ]}
        projectThreads={[]}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
      />
    )

    // local-run hides delete, scenario thread shows delete
    expect(
      screen.queryByRole('button', { name: '删除线程 Codex 本地会话' })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '删除线程 工作台线程' })
    ).toBeInTheDocument()

    // Pin button
    fireEvent.click(screen.getByRole('button', { name: '置顶 Codex 本地会话' }))
    expect(onTogglePinThread).toHaveBeenCalledWith('run:r1')

    // Inline rename
    fireEvent.click(screen.getByRole('button', { name: '重命名 工作台线程' }))
    const input = screen.getByRole('textbox', { name: '重命名线程' })
    fireEvent.change(input, { target: { value: '主线重构讨论' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onRenameThread).toHaveBeenCalledWith('thread:s1', '主线重构讨论')
  })
})
