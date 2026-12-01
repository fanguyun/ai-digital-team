import { fireEvent, render, screen } from '@testing-library/react'

import { useQuery } from '@cedarjs/web'

import TaskDiffViewer from './TaskDiffViewer'

jest.mock('@cedarjs/web', () => ({
  useQuery: jest.fn(),
}))

describe('TaskDiffViewer', () => {
  it('renders file list and switches unified diff patch on selection', () => {
    useQuery.mockReturnValue({
      loading: false,
      error: null,
      refetch: jest.fn(),
      data: {
        taskWorktreeDiff: {
          taskId: 't1',
          projectName: '个人数字团队',
          repoPath: '/tmp/repo',
          baseBranch: 'main',
          baseCommit: 'abcdef1234567890',
          branchName: 'pdt/task-12345678',
          worktreePath: '/tmp/wt',
          worktreeStatus: 'ACTIVE',
          totalFiles: 2,
          totalAdded: 5,
          totalRemoved: 1,
          files: [
            {
              path: 'src/a.ts',
              status: 'M',
              added: 2,
              removed: 1,
              isBinary: false,
              truncated: false,
              patch: '@@ -1 +1,2 @@\n-old\n+new line A',
            },
            {
              path: 'src/b.ts',
              status: 'A',
              added: 3,
              removed: 0,
              isBinary: false,
              truncated: false,
              patch: '@@ -0,0 +1,3 @@\n+export const b = 1',
            },
          ],
        },
      },
    })

    render(<TaskDiffViewer taskId="t1" />)

    expect(screen.getByText('pdt/task-12345678')).toBeInTheDocument()
    expect(screen.getByText('+new line A')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('option', { name: /src\/b\.ts/ }))
    expect(screen.getByText('+export const b = 1')).toBeInTheDocument()
  })
})
