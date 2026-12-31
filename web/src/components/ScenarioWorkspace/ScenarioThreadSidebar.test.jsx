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
  beforeEach(() => {
    window.localStorage.removeItem('pdt-sidebar-agent-filter')
  })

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

  it('collapses and expands all projects with one click', () => {
    render(
      <ScenarioThreadSidebar
        activeThreadKey=""
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        scenarios={[]}
        standaloneThreads={[]}
        projectThreads={[
          {
            projectId: 'p1',
            projectKey: 'alpha',
            projectName: '项目甲',
            defaultBranch: 'main',
            gitValid: true,
            threadKey: 'project:p1',
            activeTaskCount: 0,
            threads: buildThreads('甲', 2, 'p1'),
          },
          {
            projectId: 'p2',
            projectKey: 'beta',
            projectName: '项目乙',
            defaultBranch: 'main',
            gitValid: true,
            threadKey: 'project:p2',
            activeTaskCount: 0,
            threads: buildThreads('乙', 2, 'p2'),
          },
        ]}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
      />
    )

    // Default collapsed when inactive
    expect(screen.queryByText('甲线程 1')).not.toBeInTheDocument()
    expect(screen.queryByText('乙线程 1')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '一键展开全部项目' }))
    expect(screen.getByText('甲线程 1')).toBeInTheDocument()
    expect(screen.getByText('乙线程 1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '一键折叠全部项目' }))
    expect(screen.queryByText('甲线程 1')).not.toBeInTheDocument()
    expect(screen.queryByText('乙线程 1')).not.toBeInTheDocument()
  })

  it('filters standalone threads and project groups by selected local agent', () => {
    // No "全部" tab; defaults to first agent (Codex) even if legacy 'all' was stored
    window.localStorage.setItem('pdt-sidebar-agent-filter', 'all')
    render(
      <ScenarioThreadSidebar
        activeThreadKey=""
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        scenarios={[]}
        standaloneThreads={[
          {
            threadKey: 'run:c-solo',
            title: 'Codex 独立对话',
            source: 'local-run',
            platform: 'codex',
            projectId: null,
            activeTaskCount: 0,
            messageCount: 1,
          },
          {
            threadKey: 'run:d-solo',
            title: 'DSH 独立对话',
            source: 'local-run',
            platform: 'deepseek-harness',
            projectId: null,
            activeTaskCount: 0,
            messageCount: 1,
          },
        ]}
        projectThreads={[
          {
            projectId: 'p1',
            projectKey: 'digital-team',
            projectName: '个人数字团队',
            defaultBranch: 'main',
            gitValid: true,
            threadKey: 'project:p1',
            activeTaskCount: 0,
            threads: [
              {
                threadKey: 'run:c-proj',
                title: 'Codex 项目对话',
                source: 'local-run',
                platform: 'codex',
                projectId: 'p1',
                activeTaskCount: 0,
                messageCount: 2,
              },
            ],
          },
          {
            projectId: 'local:game-master-console',
            projectKey: 'game-master-console',
            projectName: 'game-master-console',
            defaultBranch: '',
            gitValid: false,
            threadKey: 'local-project:game-master-console',
            activeTaskCount: 0,
            threads: [
              {
                threadKey: 'run:d-proj',
                title: 'DSH 后台排查',
                source: 'local-run',
                platform: 'deepseek-harness',
                projectId: null,
                activeTaskCount: 0,
                messageCount: 3,
              },
            ],
          },
        ]}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
      />
    )

    // Defaults to Codex and hides "全部"
    expect(screen.queryByRole('tab', { name: '全部' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Codex' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(screen.getByText('Codex 独立对话')).toBeInTheDocument()
    expect(screen.queryByText('DSH 独立对话')).not.toBeInTheDocument()
    expect(screen.getByText('个人数字团队')).toBeInTheDocument()
    expect(screen.queryByText('Codex 项目对话')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '个人数字团队' }))
    expect(screen.getByText('Codex 项目对话')).toBeInTheDocument()
    expect(screen.queryByText('game-master-console')).not.toBeInTheDocument()
    expect(screen.queryByText('DSH 后台排查')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '在 个人数字团队 下新开线程' })
    ).toBeInTheDocument()

    // Filter to DSH
    fireEvent.click(screen.getByRole('tab', { name: 'DSH' }))
    expect(screen.queryByText('Codex 独立对话')).not.toBeInTheDocument()
    expect(screen.getByText('DSH 独立对话')).toBeInTheDocument()
    expect(screen.queryByText('个人数字团队')).not.toBeInTheDocument()
    expect(screen.getByText('game-master-console')).toBeInTheDocument()
    expect(screen.queryByText('DSH 后台排查')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'game-master-console' }))
    expect(screen.getByText('DSH 后台排查')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', {
        name: '在 game-master-console 下新开线程',
      })
    ).not.toBeInTheDocument()
  })

  it('shows empty projects matching agent platforms, keeps projects collapsed by default, and adopts discovered projects', () => {
    const onAdoptProject = jest.fn()
    render(
      <ScenarioThreadSidebar
        activeThreadKey=""
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        onAdoptProject={onAdoptProject}
        scenarios={[]}
        standaloneThreads={[]}
        projectThreads={[1, 2, 3, 4]
          .map((idx) => ({
            projectId: `local:proj-${idx}`,
            projectKey: `proj-${idx}`,
            projectName: `本地项目${idx}`,
            rootPath: `/Users/fan/proj-${idx}`,
            defaultBranch: '',
            gitValid: false,
            platforms: ['codex'],
            threadKey: `local-project:proj-${idx}`,
            activeTaskCount: 0,
            threads: [
              {
                threadKey: `run:codex-session:s-${idx}`,
                title: `会话 ${idx}`,
                source: 'local-run',
                platform: 'codex',
                projectId: null,
                lastActivityAt: new Date(
                  Date.UTC(2026, 11, 29, 10, 10 - idx, 0)
                ).toISOString(),
                activeTaskCount: 0,
                messageCount: 1,
              },
            ],
          }))
          .concat([
            {
              projectId: 'local:books',
              projectKey: 'books',
              projectName: 'books',
              rootPath: '/Users/fan/Downloads/books',
              defaultBranch: '',
              gitValid: false,
              platforms: ['codex'],
              threadKey: 'local-project:books',
              activeTaskCount: 0,
              threads: [],
            },
          ])}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Codex' }))
    // Empty project belonging to Codex is still shown
    expect(screen.getByText('books')).toBeInTheDocument()
    // All projects start collapsed by default
    expect(screen.queryByText('会话 1')).not.toBeInTheDocument()
    expect(screen.queryByText('会话 2')).not.toBeInTheDocument()
    expect(screen.queryByText('会话 3')).not.toBeInTheDocument()
    expect(screen.queryByText('会话 4')).not.toBeInTheDocument()

    // Local project supports direct new thread creation AND one-click adopt
    fireEvent.click(
      screen.getByRole('button', { name: '在 本地项目1 下新开线程' })
    )
    fireEvent.click(
      screen.getByRole('button', { name: '纳管项目 本地项目1 为工作区' })
    )
    expect(onAdoptProject).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'local:proj-1',
        projectName: '本地项目1',
        rootPath: '/Users/fan/proj-1',
      })
    )
  })

  it('orders projects by nativePositions and threads by nativeOrder when filtering a local agent', () => {
    render(
      <ScenarioThreadSidebar
        activeThreadKey=""
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        scenarios={[]}
        standaloneThreads={[]}
        projectThreads={[
          {
            projectId: 'local:later',
            projectKey: 'later',
            projectName: '靠后项目',
            defaultBranch: '',
            gitValid: false,
            platforms: ['deepseek-harness'],
            nativePositions: { 'deepseek-harness': 2 },
            threadKey: 'local-project:later',
            activeTaskCount: 0,
            threads: [],
          },
          {
            projectId: 'local:first',
            projectKey: 'first',
            projectName: '靠前项目',
            defaultBranch: '',
            gitValid: false,
            platforms: ['deepseek-harness'],
            nativePositions: { 'deepseek-harness': 0 },
            threadKey: 'local-project:first',
            activeTaskCount: 0,
            threads: [
              {
                threadKey: 'run:dsh-session:s2',
                title: '第二条（时间更晚）',
                source: 'local-run',
                platform: 'deepseek-harness',
                projectId: null,
                lastActivityAt: '2026-12-29T10:00:00.000Z',
                activeTaskCount: 0,
                messageCount: 1,
                nativeOrder: 1,
              },
              {
                threadKey: 'run:dsh-session:s1',
                title: '第一条（原生靠前）',
                source: 'local-run',
                platform: 'deepseek-harness',
                projectId: null,
                lastActivityAt: '2026-10-01T10:00:00.000Z',
                activeTaskCount: 0,
                messageCount: 1,
                nativeOrder: 0,
              },
            ],
          },
        ]}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('tab', { name: 'DSH' }))
    const projectLabels = screen.getAllByText(/靠[前后]项目/)
    expect(projectLabels.map((el) => el.textContent)).toEqual([
      '靠前项目',
      '靠后项目',
    ])

    fireEvent.click(screen.getByRole('button', { name: '靠前项目' }))
    const threadLabels = screen.getAllByText(/第[一二]条/)
    expect(threadLabels.map((el) => el.textContent)).toEqual([
      '第一条（原生靠前）',
      '第二条（时间更晚）',
    ])
  })

  it('shows a flashing unread badge only for threads with new replies', () => {
    render(
      <ScenarioThreadSidebar
        activeThreadKey="thread:t-1"
        onSelectThread={jest.fn()}
        onCreateThread={jest.fn()}
        scenarios={[
          {
            id: 's1',
            key: 'main-chat',
            name: '主聊天',
            icon: 'sparkles',
            lastActivityAt: new Date().toISOString(),
            lastMessagePreview: '你好',
            activeTaskCount: 0,
          },
        ]}
        standaloneThreads={buildThreads('独立', 2, null)}
        projectThreads={[]}
        draftThreads={[]}
        searchQuery=""
        onSearchChange={jest.fn()}
        unreadThreadKeys={new Set(['thread:t-2', 'scenario:main-chat'])}
      />
    )

    const badges = screen.getAllByLabelText('有新回复')
    expect(badges).toHaveLength(2)
    expect(screen.getAllByText('新回复')).toHaveLength(2)
    // 当前打开的线程不显示未读标记
    expect(badges.some((badge) => badge.closest('.is-active'))).toBe(false)
  })
})
