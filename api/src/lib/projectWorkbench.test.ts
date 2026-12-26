import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  classifyWorkbenchCommand,
  commitProjectChanges,
  executeWorkbenchCommand,
  listProjectDirectory,
  readProjectFile,
  readProjectGitDiff,
  readProjectGitStatus,
  resolveSafeProjectPath,
  searchProjectContent,
  stageProjectFiles,
} from './projectWorkbench'

describe('projectWorkbench', () => {
  let tempRoot: string

  beforeEach(() => {
    tempRoot = mkdtempSync(path.join(os.tmpdir(), 'flock-wb-test-'))
    mkdirSync(path.join(tempRoot, 'src'), { recursive: true })
    mkdirSync(path.join(tempRoot, 'node_modules', 'pkg'), { recursive: true })
    writeFileSync(
      path.join(tempRoot, 'src', 'index.ts'),
      'export const v = 1\n'
    )
    writeFileSync(path.join(tempRoot, '.env'), 'SECRET=topsecret\n')
    writeFileSync(
      path.join(tempRoot, 'src', 'bin.dat'),
      Buffer.from([0, 1, 2, 3, 0, 4])
    )
    writeFileSync(
      path.join(tempRoot, 'node_modules', 'pkg', 'ignored.js'),
      'module.exports = 1\n'
    )
  })

  afterEach(() => {
    rmSync(tempRoot, { recursive: true, force: true })
  })

  it('blocks path traversal outside project root', () => {
    expect(() => resolveSafeProjectPath(tempRoot, '../etc/passwd')).toThrow(
      '禁止访问项目目录之外的文件'
    )
    expect(() => resolveSafeProjectPath(tempRoot, '/etc/hosts')).toThrow(
      '禁止访问项目目录之外的文件'
    )
    const safe = resolveSafeProjectPath(tempRoot, 'src/index.ts')
    expect(safe.relativePath).toBe('src/index.ts')
  })

  it('lists directories skipping node_modules and marks sensitive files', async () => {
    const entries = await listProjectDirectory(tempRoot)
    const names = entries.map((e) => e.name)
    expect(names).toContain('src')
    expect(names).not.toContain('node_modules')

    const envEntry = entries.find((e) => e.name === '.env')
    expect(envEntry?.sensitive).toBe(true)

    const found = await listProjectDirectory(tempRoot, '', 'index.ts')
    expect(found.map((e) => e.path)).toEqual(['src/index.ts'])
  })

  it('reads text files, detects binary files, and blocks .env previews', () => {
    const text = readProjectFile(tempRoot, 'src/index.ts')
    expect(text.language).toBe('ts')
    expect(text.binary).toBe(false)
    expect(text.content).toContain('export const v = 1')

    const bin = readProjectFile(tempRoot, 'src/bin.dat')
    expect(bin.binary).toBe(true)

    expect(() => readProjectFile(tempRoot, '.env')).toThrow(
      '敏感凭证文件不支持在工作台预览'
    )
  })

  it('reads git status and diff for tracked and untracked files', async () => {
    execFileSync('git', ['init'], { cwd: tempRoot })
    execFileSync('git', ['add', 'src/index.ts'], { cwd: tempRoot })
    execFileSync(
      'git',
      [
        '-c',
        'user.name=test',
        '-c',
        'user.email=test@local',
        'commit',
        '-m',
        'init',
      ],
      { cwd: tempRoot }
    )

    writeFileSync(
      path.join(tempRoot, 'src', 'index.ts'),
      'export const v = 2\n'
    )
    writeFileSync(
      path.join(tempRoot, 'src', 'new.ts'),
      'export const added = true\n'
    )

    const status = await readProjectGitStatus(tempRoot)
    expect(status.valid).toBe(true)
    expect(status.commits).toHaveLength(1)
    expect(status.files.some((f) => f.path === 'src/index.ts')).toBe(true)
    expect(
      status.files.some((f) => f.path === 'src/new.ts' && f.untracked)
    ).toBe(true)

    const trackedDiff = await readProjectGitDiff(tempRoot, {
      filePath: 'src/index.ts',
    })
    expect(trackedDiff.added).toBe(1)
    expect(trackedDiff.removed).toBe(1)
    expect(trackedDiff.diff).toContain('-export const v = 1')
    expect(trackedDiff.diff).toContain('+export const v = 2')

    const untrackedDiff = await readProjectGitDiff(tempRoot, {
      filePath: 'src/new.ts',
    })
    expect(untrackedDiff.added).toBe(2)
    expect(untrackedDiff.diff).toContain('+export const added = true')
  })

  it('classifies commands and enforces guardrails', async () => {
    expect(classifyWorkbenchCommand('git status').riskLevel).toBe('READ_ONLY')
    expect(
      classifyWorkbenchCommand('node scripts/verify-smoke.mjs').riskLevel
    ).toBe('MUTATING')
    expect(classifyWorkbenchCommand('rm -rf /tmp/foo').riskLevel).toBe(
      'BLOCKED'
    )
    expect(
      classifyWorkbenchCommand('git push origin main --force').riskLevel
    ).toBe('BLOCKED')

    const blocked = await executeWorkbenchCommand(tempRoot, 'sudo ls', true)
    expect(blocked.status).toBe('BLOCKED')

    const needsConfirm = await executeWorkbenchCommand(
      tempRoot,
      'touch newfile.txt',
      false
    )
    expect(needsConfirm.status).toBe('NEEDS_CONFIRMATION')

    const readOnly = await executeWorkbenchCommand(tempRoot, 'pwd', false)
    expect(readOnly.status).toBe('EXECUTED')
    expect(readOnly.exitCode).toBe(0)
  })

  it('searches content skipping sensitive files and handles stage/commit safely', async () => {
    const hits = await searchProjectContent(tempRoot, 'export const v')
    expect(hits).toEqual([
      {
        path: 'src/index.ts',
        name: 'index.ts',
        line: 1,
        text: 'export const v = 1',
      },
    ])
    const secretHits = await searchProjectContent(tempRoot, 'topsecret')
    expect(secretHits).toHaveLength(0)

    execFileSync('git', ['init'], { cwd: tempRoot })
    execFileSync('git', ['config', 'user.name', 'test'], { cwd: tempRoot })
    execFileSync('git', ['config', 'user.email', 'test@local'], {
      cwd: tempRoot,
    })

    await expect(commitProjectChanges(tempRoot, 'empty')).rejects.toThrow(
      '暂无已暂存的变更可提交'
    )

    const stagedStatus = await stageProjectFiles(
      tempRoot,
      ['src/index.ts'],
      false
    )
    expect(
      stagedStatus.files.some((f) => f.path === 'src/index.ts' && f.staged)
    ).toBe(true)

    const commitRes = await commitProjectChanges(tempRoot, 'feat: init file')
    expect(commitRes.shortHash).toHaveLength(7)
    expect(commitRes.summary).toContain('未自动推送')
  })
})
