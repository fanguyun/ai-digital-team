import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  archiveRepoFileToVault,
  isVaultPath,
  readVaultOrRepoText,
  resolveArtifactsRoot,
  resolveStoredFilePath,
  resolveVaultFile,
  stripVaultPrefix,
  toVaultPath,
  writeVaultFile,
} from './artifactVault'

describe('artifactVault', () => {
  let root: string
  let repoRoot: string
  let projectRoot: string
  let dataDir: string

  beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'pdt-vault-'))
    repoRoot = path.join(root, 'team-repo')
    projectRoot = path.join(root, 'other-project')
    dataDir = path.join(root, 'app-data')
    mkdirSync(repoRoot, { recursive: true })
    mkdirSync(projectRoot, { recursive: true })
    mkdirSync(dataDir, { recursive: true })
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('resolves artifacts root with PDT_ARTIFACTS_DIR > PDT_DATA_DIR/artifacts > repo/data/artifacts', () => {
    expect(
      resolveArtifactsRoot({
        env: { PDT_ARTIFACTS_DIR: '/custom/vault', PDT_DATA_DIR: dataDir },
        repoRoot,
      })
    ).toBe('/custom/vault')
    expect(
      resolveArtifactsRoot({ env: { PDT_DATA_DIR: dataDir }, repoRoot })
    ).toBe(path.join(dataDir, 'artifacts'))
    expect(resolveArtifactsRoot({ env: {}, repoRoot })).toBe(
      path.join(repoRoot, 'data', 'artifacts')
    )
  })

  it('normalizes vault paths and rejects traversal', () => {
    expect(isVaultPath('vault://plans/a/b.md')).toBe(true)
    expect(isVaultPath('docs/plans/a/b.md')).toBe(false)
    expect(stripVaultPrefix('vault://plans/./a/b.md')).toBe('plans/a/b.md')
    expect(toVaultPath('plans', 't1', 'r1.md')).toBe('vault://plans/t1/r1.md')
    expect(() => stripVaultPrefix('vault://../escape.md')).toThrow()
    expect(() => stripVaultPrefix('vault:///abs/path.md')).toThrow()
    expect(() => stripVaultPrefix('vault://')).toThrow()
  })

  it('writes vault files exclusively and blocks symlink escape', () => {
    const env = { PDT_DATA_DIR: dataDir }
    const saved = writeVaultFile('vault://plans/t1/r1.md', '# 方案正文', {
      env,
      repoRoot,
      exclusive: true,
    })
    expect(saved).toBe('vault://plans/t1/r1.md')
    expect(readVaultOrRepoText(saved, { env, repoRoot })).toBe('# 方案正文')
    // 相同内容幂等通过
    expect(
      writeVaultFile(saved, '# 方案正文', { env, repoRoot, exclusive: true })
    ).toBe(saved)
    // 不同内容拒绝覆盖
    expect(() =>
      writeVaultFile(saved, '# 不同正文', { env, repoRoot, exclusive: true })
    ).toThrow('不能覆盖')

    const outside = path.join(root, 'outside.md')
    writeFileSync(outside, 'secret', 'utf8')
    const linkPath = path.join(
      resolveArtifactsRoot({ env, repoRoot }),
      'plans',
      'link.md'
    )
    symlinkSync(outside, linkPath)
    expect(() =>
      resolveVaultFile('vault://plans/link.md', { env, repoRoot })
    ).toThrow()
  })

  it('reads repo files from projectRoot and falls back to team repoRoot for legacy docs', () => {
    const env = { PDT_DATA_DIR: dataDir }
    mkdirSync(path.join(projectRoot, 'src'), { recursive: true })
    writeFileSync(
      path.join(projectRoot, 'src/app.ts'),
      'export const a = 1',
      'utf8'
    )
    mkdirSync(path.join(repoRoot, 'docs/plans'), { recursive: true })
    writeFileSync(
      path.join(repoRoot, 'docs/plans/legacy.md'),
      'legacy plan',
      'utf8'
    )

    expect(
      readVaultOrRepoText('src/app.ts', { env, projectRoot, repoRoot })
    ).toBe('export const a = 1')
    const legacy = resolveStoredFilePath('docs/plans/legacy.md', {
      env,
      projectRoot,
      repoRoot,
    })
    expect(legacy.scope).toBe('repo')
    expect(legacy.root).toBe(repoRoot)
    expect(
      readVaultOrRepoText('docs/plans/legacy.md', {
        env,
        projectRoot,
        repoRoot,
      })
    ).toBe('legacy plan')
  })

  it('archives a repo file into vault and removes the repo temporary file', () => {
    const env = { PDT_DATA_DIR: dataDir }
    mkdirSync(path.join(repoRoot, 'docs/role-evaluations'), { recursive: true })
    const source = path.join(repoRoot, 'docs/role-evaluations/main-1.md')
    writeFileSync(source, '# 评估报告', 'utf8')

    const target = archiveRepoFileToVault(
      repoRoot,
      'docs/role-evaluations/main-1.md',
      'vault://evaluations/main-1.md',
      { env }
    )
    expect(target).toBe('vault://evaluations/main-1.md')
    expect(existsSync(source)).toBe(false)
    expect(
      readFileSync(resolveVaultFile(target!, { env, repoRoot }), 'utf8')
    ).toBe('# 评估报告')
  })
})
