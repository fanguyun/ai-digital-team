import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { useMutation, useQuery } from '@cedarjs/web'

import { copyText } from 'src/lib/clipboard'

import QuickLauncher from './QuickLauncher'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}))

jest.mock('src/lib/clipboard', () => ({
  copyText: jest.fn().mockResolvedValue(true),
}))

describe('QuickLauncher', () => {
  let createTask
  let dispatchTask
  let createWorkflowTask
  let startWorkflow
  let openMain
  let hide

  beforeEach(() => {
    window.localStorage.clear()
    createTask = jest.fn().mockResolvedValue({
      data: {
        createTask: { id: 'task-99', title: '登录超时', status: 'DRAFT' },
      },
    })
    dispatchTask = jest.fn().mockResolvedValue({
      data: { dispatchTask: { id: 'task-99', status: 'QUEUED' } },
    })
    createWorkflowTask = jest.fn().mockResolvedValue({
      data: {
        createWorkflowTask: { id: 'wf-1', workflow: { version: 1 } },
      },
    })
    startWorkflow = jest.fn().mockResolvedValue({
      data: { startWorkflow: { id: 'wf-1' } },
    })
    openMain = jest.fn()
    hide = jest.fn()
    window.flockLauncher = {
      hide,
      openMain,
      readClipboardText: jest.fn().mockResolvedValue('报错栈信息'),
      onShown: jest.fn(() => () => {}),
    }

    useQuery.mockReturnValue({
      loading: false,
      refetch: jest.fn(),
      data: {
        workspaceProjects: [
          {
            id: 'proj-1',
            key: 'flock',
            name: 'Flock 仓库',
            defaultBranch: 'main',
            gitValid: true,
          },
        ],
        workflowTemplates: [
          {
            key: 'product-flow',
            name: '产品方案接力',
            alias: '方案流',
            defaultTool: 'codex',
            enabled: true,
            builtin: false,
            steps: [
              {
                key: 's1',
                name: '拆需求',
                kind: 'AGENT',
                agentSlug: 'product-solution-agent',
              },
              { key: 'g2', name: '确认', kind: 'HUMAN', agentSlug: 'user' },
            ],
          },
        ],
        tasks: [
          {
            id: 'pending-1',
            title: '修复导航栏对齐',
            status: 'AWAITING_REVIEW',
            agentSlug: 'software-engineer-agent',
            updatedAt: '2026-12-24T02:00:00.000Z',
          },
        ],
      },
    })

    useMutation.mockImplementation((mutation) => {
      const name = mutation.definitions[0].name.value
      if (name === 'QuickLauncherCreateTask') return [createTask]
      if (name === 'QuickLauncherDispatchTask') return [dispatchTask]
      if (name === 'QuickLauncherCreateWorkflow') return [createWorkflowTask]
      if (name === 'QuickLauncherStartWorkflow') return [startWorkflow]
      return [jest.fn()]
    })
  })

  afterEach(() => {
    delete window.flockLauncher
  })

  it('routes input, cycles engine on Tab, attaches clipboard, and dispatches on Enter', async () => {
    render(<QuickLauncher />)

    const input = screen.getByRole('textbox', { name: '快速命令输入框' })
    fireEvent.click(screen.getByRole('button', { name: /修 修复问题闭环/ }))
    expect(input).toHaveValue('修 ')
    fireEvent.change(input, { target: { value: '修 登录超时' } })
    expect(screen.getByText(/软件工程师 · Codex/)).toBeInTheDocument()
    expect(screen.getByText('方案确认后写入')).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Tab' })
    expect(
      screen.getByText(/软件工程师 · DeepSeek Harness/)
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /附加剪贴板/ }))
    expect(await screen.findByText(/剪贴板 · 5 字/)).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(createTask).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            title: '登录超时',
            agentSlug: 'software-engineer-agent',
            mode: 'plan',
            readOnly: false,
            brief: expect.stringContaining('报错栈信息'),
          }),
        },
      })
    })
    await waitFor(() => {
      expect(dispatchTask).toHaveBeenCalledWith({
        variables: { id: 'task-99', tool: 'deepseek-harness' },
      })
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      '已派发给「软件工程师」'
    )
  })

  it('opens actions view on 待确认 and navigates directly to pending task', () => {
    render(<QuickLauncher />)

    const input = screen.getByRole('textbox', { name: '快速命令输入框' })
    fireEvent.change(input, { target: { value: '待确认' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(openMain).toHaveBeenCalledWith({ view: 'actions' })

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /修复导航栏对齐/ }))
    expect(openMain).toHaveBeenLastCalledWith({
      view: 'tasks',
      taskId: 'pending-1',
      section: 'review',
    })

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(hide).toHaveBeenCalledTimes(1)
  })

  it('copies structured L0 foreground context on Shift+Enter', async () => {
    render(<QuickLauncher />)

    const input = screen.getByRole('textbox', { name: '快速命令输入框' })
    fireEvent.change(input, { target: { value: '审 登录模块' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })

    await waitFor(() => {
      expect(copyText).toHaveBeenCalledWith(
        expect.stringContaining('agents/qa-security-engineer-agent/AGENTS.md')
      )
    })
    expect(screen.getByRole('status')).toHaveTextContent('已复制前台上下文指令')
    expect(createTask).not.toHaveBeenCalled()
  })

  it('supports embedded main-window dialog mode with close, in-app navigation, and autoSubmit', async () => {
    const onClose = jest.fn()
    const onNavigateMain = jest.fn()

    render(
      <QuickLauncher
        embedded
        initialInput="修 登录超时"
        autoSubmit
        requestToken={123}
        onClose={onClose}
        onNavigateMain={onNavigateMain}
      />
    )

    expect(screen.getByRole('dialog', { name: '快速指令' })).toBeInTheDocument()

    await waitFor(() => {
      expect(createTask).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            title: '登录超时',
            agentSlug: 'software-engineer-agent',
          }),
        },
      })
    })
    await waitFor(() => {
      expect(dispatchTask).toHaveBeenCalledWith({
        variables: { id: 'task-99', tool: 'codex' },
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /修复导航栏对齐/ }))
    expect(onNavigateMain).toHaveBeenCalledWith({
      view: 'tasks',
      taskId: 'pending-1',
      section: 'review',
    })
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(screen.getByRole('textbox', { name: '快速命令输入框' }), {
      key: 'Escape',
    })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('creates and starts a custom multi-step workflow from its launcher alias', async () => {
    render(<QuickLauncher />)

    const input = screen.getByRole('textbox', { name: '快速命令输入框' })
    fireEvent.change(input, { target: { value: '方案流 登录改版' } })
    expect(screen.getByText(/多步工作流 · 2 步/)).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(createWorkflowTask).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            templateKey: 'product-flow',
            title: '登录改版',
            questions: '登录改版',
          }),
        },
      })
    })
    await waitFor(() => {
      expect(startWorkflow).toHaveBeenCalledWith({
        variables: { taskId: 'wf-1', version: 1, tool: 'codex' },
      })
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      '已启动工作流「产品方案接力」'
    )
  })
})
