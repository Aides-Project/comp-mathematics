import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { project } from './tools.mjs'

const example = new URL('../examples/host/', import.meta.url)

test('The optional host v1 contract is scoped and packages without its fixtures', t => {
  const {dir, run} = project(t, example)
  const info = run(['inspect', 'component', 'operations.d.ts'])
  assert.equal(info.manifest.minAidesVersion, '0.8.0')
  assert.deepEqual(info.hostOperations, [{
    connector: 'files', operation: 'inspect', adapter: 'host', capability: 'file', action: 'read', version: 1
  }])
  assert.deepEqual(info.capabilities, [{
    connector: 'files', operation: 'inspect', adapter: 'host', effects: ['read'],
    resources: ['directory'], availability: ['agent', 'view']
  }])
  assert.match(readFileSync(join(dir, 'operations.d.ts'), 'utf8'), /"reference": string/)
  assert.deepEqual(run(['validate']).files.sort(), ['component.json', 'connector/files.json'])
  const contracts = run(['test', 'component', 'contracts.json'])
  assert.equal(contracts.cases, 8)
  const pkg = run(['package'])
  const archive = join('dist', pkg.filename)
  assert.equal(run(['verify', archive, archive + '.sha256']).sha256, contracts.sha256)
})

test('Host v1 accepts later 0.8 patch releases', t => {
  const {dir, run} = project(t, example)
  const path = join(dir, 'component/component.json')
  const manifest = JSON.parse(readFileSync(path))
  manifest.minAidesVersion = '0.8.9'
  writeFileSync(path, JSON.stringify(manifest))
  const pkg = run(['package'])
  const archive = join('dist', pkg.filename)
  assert.equal(run(['verify', archive, archive + '.sha256']).sha256, pkg.sha256)
})

test('Packaging rejects downgraded or broadened host declarations', t => {
  const {dir, run} = project(t, example)
  const manifest = join(dir, 'component/component.json')
  const connector = join(dir, 'component/connector/files.json')
  function reject(path, change, field) {
    const original = readFileSync(path)
    const value = JSON.parse(original)
    change(value)
    writeFileSync(path, JSON.stringify(value))
    const error = run(['package'], 1)
    assert.equal(error.ok, false)
    assert.equal(error.field, 'connector/files.json#/operations/0/' + field)
    writeFileSync(path, original)
  }
  reject(manifest, m => m.minAidesVersion = '0.7.999', 'execution')
  reject(connector, c => c.operations[0].execution.version = 2, 'execution/version')
  reject(connector, c => c.operations[0].effects.push('update'), 'effects')
  reject(connector, c => c.operations[0].availability.push('script'), 'availability')
  reject(connector, c => delete c.operations[0].resources, 'resources')
})
