import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { cli, project } from './tools.mjs'

const example = new URL('../examples/oauth/', import.meta.url)
const read = path => JSON.parse(readFileSync(path))

test('The demo reads only on an explicit View action and shows just the title', () => {
  const page = read(new URL('component/views/panel.json', example))
  assert.deepEqual(page.dataSources, [])
  assert.equal(page.actions.length, 1)
  const [action] = page.actions
  assert.equal(action.operation, 'items')
  assert.deepEqual(action.input, {})
  assert.ok(page.layout.some(n => n.type === 'binding'))
  assert.ok(page.layout.some(n => n.type === 'button' && n.action === action.id))
  const result = page.layout.find(n => n.type === 'result' && n.action === action.id)
  assert.deepEqual(result.fields, ['title'])
})

test('The standalone archive has a scoped service read and bilingual View', t => {
  const {run} = project(t, example)
  const info = run(['inspect'])
  assert.deepEqual(info.hostOperations, [{
    connector: 'demo', operation: 'items', adapter: 'host', version: 1,
    capability: 'service', action: 'read', profile: {id: 'oauth.demo'}
  }])
  assert.deepEqual(info.capabilities, [{
    connector: 'demo', operation: 'items', adapter: 'host', effects: ['read', 'outbound'],
    availability: ['view'], resources: ['resource'], connection: 'demo', destination: 'https://api.example.com'
  }])
  assert.deepEqual(run(['validate']).files.sort(), [
    'component.json', 'connector/demo.json', 'locales/en.json', 'locales/zh-Hans.json', 'views/panel.json'
  ])
  const {locales} = run(['locales'])
  for (const language of ['en', 'zh-Hans']) assert.deepEqual(locales.coverage[language].missing, [])
  assert.deepEqual(locales.unused, [])
  const contracts = run(['test', 'component', 'contracts.json'])
  assert.equal(contracts.cases, 10)
  const archive = join('dist', run(['package']).filename)
  assert.equal(run(['verify', archive, archive + '.sha256']).sha256, contracts.sha256)
})

test('OAuth tooling matches the external registration and rejects a fork or wider access', t => {
  const {dir, run} = project(t, example)
  const fixtures = join(dirname(cli), '../conformance/oauth')
  const payload = join(fixtures, 'payload.json')
  const source = join(fixtures, 'source.json')
  const archive = join('dist', run(['package']).filename)
  for (const target of ['component', archive]) {
    assert.deepEqual(run(['oauth', payload, target, source]).matches, ['demo'])
  }
  const fork = read(source)
  fork.repositoryID += 1
  writeFileSync(join(dir, 'fork.json'), JSON.stringify(fork))
  assert.equal(run(['oauth', payload, archive, 'fork.json'], 1).field, 'source')
  const path = join(dir, 'component/connector/demo.json')
  const connector = read(path)
  connector.operations[0].availability.push('agent')
  writeFileSync(path, JSON.stringify(connector))
  assert.equal(run(['package'], 1).ok, false)
})
