import { fireEvent, render, screen } from '@testing-library/react'

import { useQuery } from '@cedarjs/web'

import TaskPulse from './TaskPulse'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
}))

describe('TaskPulse', () => {
  it('passes matching column and time filters when clicking metric items', () => {
    const onOpenTasks = jest.fn()
    useQuery.mockReturnValue({
      loading: false,
      data: {
        taskPulse: {
          awaitingReview: 2,
          running: 1,
          queued: 3,
          completedToday: 4,
          failedToday: 1,
        },
      },
    })

    render(<TaskPulse onOpenTasks={onOpenTasks} />)

    fireEvent.click(screen.getByRole('button', { name: /待验收/ }))
    expect(onOpenTasks).toHaveBeenLastCalledWith({
      column: 'review',
      label: '待验收',
    })

    fireEvent.click(screen.getByRole('button', { name: /今日失败/ }))
    expect(onOpenTasks).toHaveBeenLastCalledWith({
      column: 'closed',
      timeTab: 'today',
      label: '今日失败',
    })

    fireEvent.click(screen.getByRole('button', { name: /打开任务看板/ }))
    expect(onOpenTasks).toHaveBeenLastCalledWith()
  })
})
