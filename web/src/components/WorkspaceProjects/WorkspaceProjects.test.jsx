import { render, screen } from '@testing-library/react'

import { useMutation, useQuery } from '@cedarjs/web'

import WorkspaceProjects from './WorkspaceProjects'

jest.mock('@cedarjs/web', () => ({
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}))

describe('WorkspaceProjects', () => {
  it('renders registered projects with git status and active worktree count', () => {
    useQuery.mockImplementation((_query, options) => {
      if (options?.skip) return { refetch: jest.fn() }
      return {
        loading: false,
        error: null,
        refetch: jest.fn(),
        data: {
          workspaceProjects: [
            {
              id: 'p1',
              key: 'digital-team',
              name: '个人数字团队',
              repoPath: '/Users/fan/ai-digital-team',
              defaultBranch: 'main',
              symlinkPaths: ['.env', 'node_modules'],
              isBuiltin: true,
              gitValid: true,
              currentBranch: 'main',
              branches: ['main'],
              dirty: false,
              changedCount: 0,
              activeWorktreeCount: 2,
              gitError: null,
            },
          ],
        },
      }
    })
    useMutation.mockReturnValue([jest.fn(), { loading: false }])

    render(<WorkspaceProjects />)

    expect(screen.getByText('个人数字团队')).toBeInTheDocument()
    expect(screen.getByText('工作区干净')).toBeInTheDocument()
    expect(screen.getByText('活跃 Worktree：2')).toBeInTheDocument()
  })
})
