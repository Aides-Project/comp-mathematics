// Run manually with the disposable AidesComponentRunner executable.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {isAbsolute} from 'node:path'

const runner = process.env.AIDES_COMPONENT_RUNNER
assert.ok(runner && isAbsolute(runner))
const source = readFileSync('component/connector/scripts/calculate.js','utf8')
function run(input,timeout=3000) {
  return spawnSync(runner,[],{input:JSON.stringify({source,input})+'\n',encoding:'utf8',timeout,killSignal:'SIGTERM'})
}
const heavy = {mode:'integrate',f:'exp(20*x)',lower:'0',upper:'1'}
const cancelled = run(heavy,10)
assert.equal(cancelled.error?.code,'ETIMEDOUT')
assert.equal(cancelled.signal,'SIGTERM')
assert.equal(cancelled.stdout,'')
const limited = run(heavy)
assert.equal(limited.status,0)
assert.equal(JSON.parse(limited.stdout.slice(1)).status,'budget')
const next = run({mode:'evaluate',f:'x^2',x:'3'})
assert.equal(next.status,0)
assert.equal(JSON.parse(next.stdout.slice(1)).value,9)
console.log('Cancelled with no partial output. Budget limit and independent retry verified.')
