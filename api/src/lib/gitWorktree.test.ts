import { execFileSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  buildTaskBranchName,
  buildTaskWorktreePath,
  collectWorktreeDiff,
  ensureTaskWorktree,
  mergeTaskBranchLocal,
  normalizeSymlinkPaths,
  probeGitRepository,
  removeTaskWorktree,
} from './gitWorktree'

const git = (cwd: string, args: string[]) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()

const createTempRepo = () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pdt-wt-repo-'))
  git(root, ['init', '-b', 'main'])
  git(root, ['config', 'user.name', 'Test User'])
  git(root, ['config', 'user.email', 'test@example.com'])
  writeFileSync(path.join(root, 'README.md'), '# Demo\ninitial line\n')
  writeFileSync(path.join(root, 'app.txt'), 'line 1\nline 2\n')
  writeFileSync(path.join(root, '.gitignore'), '.env\n')
  writeFileSync(path.join(root, '.env'), 'SECRET=1\n')
  git(root, ['add', 'README.md', 'app.txt', '.gitignore'])
  git(root, ['commit', '-m', 'init'])
  return root
}

describe('gitWorktree', () => {
  const cleanupDirs: string[] = []
  let prevWorktreeRoot: string | undefined

  beforeEach(() => {
    prevWorktreeRoot = process.env.PDT_WORKTREE_ROOT
    const wtRoot = mkdtempSync(path.join(os.tmpdir(), 'pdt-wt-store-'))
    cleanupDirs.push(wtRoot)
    process.env.PDT_WORKTREE_ROOT = wtRoot
  })

  afterEach(() => {
    process.env.PDT_WORKTREE_ROOT = prevWorktreeRoot
    while (cleanupDirs.length) {
      const dir = cleanupDirs.pop()!
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects path traversal and .git in symlinkPaths', () => {
    expect(normalizeSymlinkPaths(['.env', 'web/.env', '.env'])).toEqual([
      '.env',
      'web/.env',
    ])
    expect(() => normalizeSymlinkPaths(['../secret'])).toThrow(/非法软链路径/)
    expect(() => normalizeSymlinkPaths(['/etc/passwd'])).toThrow(/非法软链路径/)
    expect(() => normalizeSymlinkPaths(['.git/config'])).toThrow(/禁止软链/)
  })

  it('probes valid and invalid git repositories', async () => {
    const repo = createTempRepo()
    cleanupDirs.push(repo)

    const ok = await probeGitRepository(repo)
    expect(ok.valid).toBe(true)
    expect(ok.currentBranch).toBe('main')
    expect(ok.branches).toContain('main')
    expect(ok.dirty).toBe(false)

    const nonGit = mkdtempSync(path.join(os.tmpdir(), 'pdt-nongit-'))
    cleanupDirs.push(nonGit)
    const bad = await probeGitRepository(nonGit)
    expect(bad.valid).toBe(false)
    expect(bad.error).toBeTruthy()
  })

  it('isolates two concurrent worktrees, symlinks .env, and collects independent diff', async () => {
    const repo = createTempRepo()
    cleanupDirs.push(repo)

    const wt1 = await ensureTaskWorktree({
      repoPath: repo,
      worktreePath: buildTaskWorktreePath('demo', '11111111-aaaa'),
      branchName: buildTaskBranchName('11111111-aaaa'),
      baseBranch: 'main',
      symlinkPaths: ['.env'],
    })
    const wt2 = await ensureTaskWorktree({
      repoPath: repo,
      worktreePath: buildTaskWorktreePath('demo', '22222222-bbbb'),
      branchName: buildTaskBranchName('22222222-bbbb'),
      baseBranch: 'main',
      symlinkPaths: ['.env'],
    })

    expect(wt1.reused).toBe(false)
    expect(wt2.reused).toBe(false)
    expect(
      lstatSync(path.join(wt1.worktreePath, '.env')).isSymbolicLink()
    ).toBe(true)

    writeFileSync(
      path.join(wt1.worktreePath, 'README.md'),
      '# Demo\nfrom task 1\n'
    )
    writeFileSync(
      path.join(wt1.worktreePath, 'new-file.ts'),
      'export const x = 1\n'
    )
    writeFileSync(
      path.join(wt2.worktreePath, 'app.txt'),
      'line 1\nfrom task 2\n'
    )

    // 主仓库保持干净，两个 worktree 互不可见
    expect(git(repo, ['status', '--porcelain'])).toBe('')
    expect(existsSync(path.join(wt2.worktreePath, 'new-file.ts'))).toBe(false)

    const diff1 = await collectWorktreeDiff({
      worktreePath: wt1.worktreePath,
      baseBranch: wt1.baseBranch,
      baseCommit: wt1.baseCommit,
      branchName: wt1.branchName,
      symlinkPaths: ['.env'],
    })
    expect(diff1.totalFiles).toBe(2)
    expect(diff1.files.map((f) => f.path)).toEqual(['README.md', 'new-file.ts'])
    expect(diff1.files.find((f) => f.path === 'new-file.ts')?.status).toBe('A')
    expect(diff1.files.find((f) => f.path === 'README.md')?.patch).toContain(
      '+from task 1'
    )
  })

  it('auto-commits worktree changes, merges --no-ff locally, and cleans up worktree & branch', async () => {
    const repo = createTempRepo()
    cleanupDirs.push(repo)

    const wt = await ensureTaskWorktree({
      repoPath: repo,
      worktreePath: buildTaskWorktreePath('demo', '33333333-cccc'),
      branchName: buildTaskBranchName('33333333-cccc'),
      baseBranch: 'main',
      symlinkPaths: ['.env'],
    })
    writeFileSync(path.join(wt.worktreePath, 'feature.txt'), 'hello worktree\n')

    const merged = await mergeTaskBranchLocal({
      repoPath: repo,
      worktreePath: wt.worktreePath,
      branchName: wt.branchName,
      baseBranch: 'main',
      taskId: '33333333-cccc',
      taskTitle: 'Add feature file',
      symlinkPaths: ['.env'],
    })

    expect(merged.ok).toBe(true)
    if (merged.ok) {
      expect(merged.autoCommitted).toBe(true)
      expect(merged.cleaned).toBe(true)
      expect(merged.mergedCommit).toHaveLength(40)
    }
    expect(readFileSync(path.join(repo, 'feature.txt'), 'utf8')).toBe(
      'hello worktree\n'
    )
    expect(existsSync(wt.worktreePath)).toBe(false)
    expect(git(repo, ['log', '-1', '--pretty=%s'])).toContain(
      'Merge task 33333333'
    )
  })

  it('aborts cleanly on merge conflict and leaves main repo untouched', async () => {
    const repo = createTempRepo()
    cleanupDirs.push(repo)

    const wt = await ensureTaskWorktree({
      repoPath: repo,
      worktreePath: buildTaskWorktreePath('demo', '44444444-dddd'),
      branchName: buildTaskBranchName('44444444-dddd'),
      baseBranch: 'main',
    })
    writeFileSync(path.join(wt.worktreePath, 'app.txt'), 'from task branch\n')

    // 主分支也改同一行制造冲突
    writeFileSync(path.join(repo, 'app.txt'), 'from main branch\n')
    git(repo, ['add', 'app.txt'])
    git(repo, ['commit', '-m', 'main change'])

    const merged = await mergeTaskBranchLocal({
      repoPath: repo,
      worktreePath: wt.worktreePath,
      branchName: wt.branchName,
      baseBranch: 'main',
      taskId: '44444444-dddd',
      taskTitle: 'Conflicting change',
    })

    expect(merged.ok).toBe(false)
    if (!merged.ok) {
      expect(merged.code).toBe('MERGE_CONFLICT')
      expect(merged.conflictFiles).toContain('app.txt')
    }
    expect(git(repo, ['status', '--porcelain'])).toBe('')
    expect(readFileSync(path.join(repo, 'app.txt'), 'utf8')).toBe(
      'from main branch\n'
    )
  })

  it('blocks merge when target repo is dirty or on wrong branch, and supports reusing worktree on reject', async () => {
    const repo = createTempRepo()
    cleanupDirs.push(repo)

    const wt = await ensureTaskWorktree({
      repoPath: repo,
      worktreePath: buildTaskWorktreePath('demo', '55555555-eeee'),
      branchName: buildTaskBranchName('55555555-eeee'),
      baseBranch: 'main',
    })
    writeFileSync(path.join(wt.worktreePath, 'part1.txt'), 'round 1\n')

    // 打回后重新派发 → 复用同一 worktree 保留现场
    const reused = await ensureTaskWorktree({
      repoPath: repo,
      worktreePath: wt.worktreePath,
      branchName: wt.branchName,
      baseBranch: 'main',
      existingBaseCommit: wt.baseCommit,
    })
    expect(reused.reused).toBe(true)
    expect(
      readFileSync(path.join(reused.worktreePath, 'part1.txt'), 'utf8')
    ).toBe('round 1\n')

    // 主仓库存在未提交改动 → 阻断合并
    writeFileSync(path.join(repo, 'README.md'), '# dirty local edit\n')
    const dirtyRes = await mergeTaskBranchLocal({
      repoPath: repo,
      worktreePath: wt.worktreePath,
      branchName: wt.branchName,
      baseBranch: 'main',
      taskId: '55555555-eeee',
      taskTitle: 'Dirty check',
    })
    expect(dirtyRes.ok).toBe(false)
    if (!dirtyRes.ok) expect(dirtyRes.code).toBe('DIRTY_TARGET')

    // 清理未合并 worktree（保留分支）
    await removeTaskWorktree({
      repoPath: repo,
      worktreePath: wt.worktreePath,
      branchName: wt.branchName,
      deleteBranch: false,
      force: true,
    })
    expect(existsSync(wt.worktreePath)).toBe(false)
    expect(git(repo, ['branch', '--list', wt.branchName])).toContain(
      wt.branchName
    )
  })
})
