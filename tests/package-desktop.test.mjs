import assert from 'node:assert/strict'
import test from 'node:test'

import {
  bumpPatchVersion,
  parsePackageArgs,
  resolveDesktopOutputDir,
} from '../scripts/package-desktop.mjs'

test('bumps patch semver versions and rejects invalid strings', () => {
  assert.equal(bumpPatchVersion('0.1.8'), '0.1.9')
  assert.equal(bumpPatchVersion('1.2.99'), '1.2.100')
  assert.throws(() => bumpPatchVersion('0.1'), /无效版本号/)
})

test('parses packaging CLI args and resolves versioned output directory', () => {
  assert.deepEqual(parsePackageArgs([]), {
    bump: 'patch',
    explicitVersion: null,
  })
  assert.deepEqual(parsePackageArgs(['--bump', 'none']), {
    bump: 'none',
    explicitVersion: null,
  })
  assert.deepEqual(parsePackageArgs(['--version=0.2.0']), {
    bump: 'patch',
    explicitVersion: '0.2.0',
  })
  assert.throws(() => parsePackageArgs(['--bump', 'major']), /不支持/)
  assert.throws(() => parsePackageArgs(['--version', 'bad']), /格式无效/)
  assert.equal(resolveDesktopOutputDir('0.1.9'), 'dist-desktop/0.1.9')
})
