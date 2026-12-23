import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { cli, project } from './tools.mjs'

const example = new URL('../examples/apple/', import.meta.url)
const read = path => JSON.parse(readFileSync(path))
const connector = 'component/connector/dictionary.json'

test('The example narrows the shared lookup contract to one explicit View action', () => {
  const vectors = read(join(dirname(cli), '../conformance/apple/vectors.json'))
  const lookup = vectors.find(row => row.name === 'apple.dictionary.lookup' && row.valid)
  const [operation] = lookup.connector.operations
  assert.ok(operation.availability.includes('view'))
  assert.deepEqual(read(new URL(connector, example)), {
    resources: lookup.connector.resources,
    operations: [{...operation, name: 'Look up a term', availability: ['view']}]
  })

  const page = read(new URL('component/views/panel.json', example))
  assert.deepEqual(page.dataSources, [])
  assert.equal(page.actions.length, 1)
  const [action] = page.actions
  assert.equal(action.operation, 'lookup')
  assert.deepEqual(action.input, {term: '$state.term'})
  assert.ok(page.layout.some(node => node.type === 'binding'))
  assert.ok(page.layout.some(node => node.type === 'input' && node.id === 'term'))
  assert.deepEqual(page.layout.filter(node => node.action).map(node => [node.type, node.action]),
    [['button', action.id], ['result', action.id]])
  assert.deepEqual(page.layout.find(node => node.type === 'result').fields, ['definition'])
})

test('The standalone Apple ZIP requires host v1 and contains only the bilingual View and connector', t => {
  const {run} = project(t, example)
  const info = run(['inspect'])
  assert.equal(info.manifest.minAidesVersion, '0.8.1')
  assert.deepEqual(info.hostRequirements, {apple: 1})
  assert.deepEqual(info.capabilities, [{
    connector: 'dictionary', operation: 'lookup', adapter: 'host', effects: ['read'],
    availability: ['view'], resources: ['resource']
  }])
  assert.deepEqual(run(['validate']).files.sort(), [
    'component.json', 'connector/dictionary.json', 'locales/en.json', 'locales/zh-Hans.json', 'views/panel.json'
  ])
  const {locales} = run(['locales'])
  assert.deepEqual(locales.unused, [])
  for (const language of ['en', 'zh-Hans']) assert.deepEqual(locales.coverage[language].missing, [])
  const contracts = run(['test', 'component', 'contracts.json'])
  assert.equal(contracts.cases, 13)
  const archive = join('dist', run(['package']).filename)
  const verified = run(['verify', archive, archive + '.sha256'])
  assert.equal(verified.sha256, contracts.sha256)
  assert.deepEqual(verified.locales, locales)
})

test('The Apple contract rejects older targets, undeclared routes and input overrides', t => {
  const {dir, run} = project(t, example)
  const path = join(dir, connector)
  const reject = (change, field) => {
    const value = read(new URL(connector, example))
    change(value.operations[0], value)
    writeFileSync(path, JSON.stringify(value))
    assert.equal(run(['package'], 1).field, 'connector/dictionary.json#/' + field)
  }
  reject(op => op.execution.profile.id = 'apple.unknown', 'operations/0/execution/profile')
  reject(op => op.execution.action = 'execute', 'operations/0/execution/action')
  reject(op => op.effects.push('outbound'), 'operations/0/effects')
  reject(op => op.availability.push('automation'), 'operations/0/availability')
  reject(op => op.input.additionalProperties = true, 'operations/0/input')
  reject(op => op.input.properties.targetDeviceID = {type: 'string'}, 'operations/0/input')
  reject((op, value) => value.resources[0].type = 'directory', 'resources')
  writeFileSync(path, readFileSync(new URL(connector, example)))
  const manifest = join(dir, 'component/component.json')
  writeFileSync(manifest, JSON.stringify({...read(manifest), minAidesVersion: '0.8.0'}))
  assert.equal(run(['package'], 1).code, 'version')
})
