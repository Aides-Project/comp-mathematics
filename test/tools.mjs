import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const cli = process.env.AIDES_COMPONENT_CLI ?? fileURLToPath(new URL('../.aides-tools/cli/index.mts', import.meta.url))

export function project(t, example) {
  const dir = mkdtempSync(join(tmpdir(), 'component-example-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  cpSync(example, dir, {recursive: true})
  function run(args, expectedStatus = 0) {
    const result = spawnSync(process.execPath, [cli, ...args, '--json'], {cwd: dir, encoding: 'utf8'})
    assert.equal(result.status, expectedStatus, result.stderr || result.stdout)
    return JSON.parse(expectedStatus ? result.stderr : result.stdout)
  }
  return {dir, run}
}
