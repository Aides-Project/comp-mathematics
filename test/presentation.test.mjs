import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,cpSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {runInNewContext} from 'node:vm'

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const cli = process.env.AIDES_COMPONENT_CLI ?? '.aides-tools/cli/index.mts'
const run = (...args) => JSON.parse(execFileSync(process.execPath,[cli,...args,'--json'],{encoding:'utf8',stdio:'pipe'}))
const fixture = read('test/fixtures/compare.json')
const page = read('component/views/functions.json')
const scatter = read('component/views/scatter.json')
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(),'mathematics-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
function form(page) {
  assert.equal(page.actions.length,1)
  assert.equal(page.actions[0].operation,'calculate')
  assert.equal(page.dataSources,undefined)
  return Object.fromEntries(Object.entries(page.actions[0].input).map(([key,value])=>
    [key,value.startsWith('$state.') ? page.state[value.slice(7)] : value]))
}
test('The real forms submit explicit, local calculations and negotiate native charts', () => {
  const manifest = read('component/component.json')
  assert.equal(manifest.minAidesVersion,'0.8.3')
  for(const id of ['functions','scatter']) {
    assert.deepEqual(manifest.views.find(view=>view.id===id).requires,['connector:math'])
  }
  assert.deepEqual(form(page),fixture.input)
  assert.deepEqual(form(scatter),{mode:'scatter', points:scatter.state.points})
  const {operations:[op]} = read('component/connector/math.json')
  assert.deepEqual(op.effects,['read'])
  assert.deepEqual(op.execution,{adapter:'javascript',script:'connector/scripts/calculate.js',reads:[]})
  assert.equal(run('inspect').hostRequirements.plotView,1)
})
test('CLI checks projections from actual calculation outputs, including hidden fields and invalid data', t => {
  const dir = workspace(t)
  const source = readFileSync('component/connector/scripts/calculate.js','utf8')
  const cases = [form(page), form(scatter), ...['solve','integrate','evaluate'].map(mode=>({...form(page),mode})),
                {...form(page),f:'sqrt(-1)'}, {...form(page),f:'1/(x-1)'}, {...form(page),f:'sqrt(x^2)/pi'}]
    .map(input=>({connector:'math',operation:'calculate',caller:'view',input,
      output:runInNewContext(source+'\nmain(input)',{input},{timeout:1000}),expect:'accept'}))
  assert.equal(cases[0].output.graph.intersections.length,2)
  assert.equal(cases[1].output.graph.series[0].style,'scatter')
  assert.equal(cases[5].output.status,'domain')
  assert.equal(cases[6].output.gaps,true)
  for(const output of [{status:'ok',latex:'\\input{file}'},{status:'ok',graph:{series:[{name:'x',style:'curve',points:[{x:0,y:1e13}]}]}}]) {
    cases.push({...cases[0],output,expect:'deny'})
  }
  const file = join(dir,'forms.json')
  writeFileSync(file,JSON.stringify(cases))
  assert.equal(run('test','component',file).cases,cases.length)
})
test('English and Chinese cover all controls, and a partial third locale preserves inputs', t => {
  const dir = workspace(t)
  const copy = join(dir,'component')
  cpSync('component',copy,{recursive:true})
  const en = read('component/locales/en.json')
  assert.deepEqual(Object.keys(read('component/locales/zh-Hans.json')).sort(),Object.keys(en).sort())
  writeFileSync(join(copy,'locales/fr.json'),JSON.stringify({'view.functions.name':'Fonctions'}))
  const {coverage,unused} = run('validate',copy).locales
  assert.deepEqual(unused,[])
  assert.equal(coverage.fr.translated,1)
  assert.ok(coverage.fr.missing.includes('action.calculate'))
  assert.deepEqual(form(read(join(copy,'views/functions.json'))),fixture.input)
})
test('Grapher requires its own View, binding, versioned selection and explicit action', () => {
  const manifest = read('component/component.json')
  const view = read('component/views/grapher.json')
  const file = read('component/connector/grapher.json')
  assert.deepEqual(manifest.views.find(entry=>entry.id==='grapher').requires,['connector:grapher'])
  assert.deepEqual(file.operations.map(op=>op.id), ['browse','grapher'])
  assert.deepEqual(file.operations[1].effects,['read','execute'])
  assert.deepEqual(view.dataSources.map(x=>x.operation), ['browse'])
  assert.deepEqual(view.actions.map(x=>x.operation), ['grapher'])
  assert.deepEqual(view.actions[0].input,{id:'$row.id',version:'$row.version'})
  const rows = view.layout.find(node=>node.source==='browse')
  assert.equal(rows.children[0].action,view.actions[0].id)
  assert.equal(rows.children[0].type,'button')
  for (const op of file.operations) {
    assert.deepEqual(op.availability,['view'])
    assert.equal(op.execution.profile.id,'apple.files')
    assert.deepEqual(op.resources,['apple'])
    assert.equal(op.input.additionalProperties,false)
  }
  assert.deepEqual(run('inspect').hostRequirements,{apple:1,plotView:1,chatSummary:1})
  assert.equal(run('test','component','test/fixtures/contracts-grapher.json').cases,20)
})

test('Only the approved calculation has a chat projection, with localized status and approximation cues', () => {
  assert.equal(scatter.chat,undefined)
  assert.equal(read('component/views/grapher.json').chat,undefined)
  assert.deepEqual(page.chat,[{mode:'summary',connector:'math',operation:'calculate',layout:'chart',
    fields:['status','latex','comparison','scope','displayValue','integralEstimate','rootSummary','previewCount',
            'preview.series','preview.x','preview.y','preview.move']}])
  assert.deepEqual(run('inspect').chatPages,['views/functions.json'])
  const {operations:[op]} = read('component/connector/math.json')
  assert.deepEqual(op.availability,['view','agent'])
  const result = page.layout.find(item=>item.type==='result')
  for(const tag of ['en','zh-Hans']) {
    const copy = read('component/locales/'+tag+'.json')
    assert.ok(copy[page.emptyState.slice(6)])
    assert.ok(copy['preview.credit'].includes('47'))
    for(const key of page.chat[0].fields) {
      const label = result.columns[key]?.label.slice(6) ?? 'field.'+key.split('.').at(-1)
      assert.ok(copy[label],label)
    }
    for(const status of op.output.properties.status.enum) assert.ok(copy['ui.status.'+status])
    assert.ok(copy['result.integral'].includes('≈'))
  }
})
test('CLI accepts Agent samples and rejects extra fields, altered coordinates and Grapher attempts', t => {
  const dir = workspace(t)
  const source = readFileSync('component/connector/scripts/calculate.js','utf8')
  const cases = [form(page),form(scatter),{mode:'evaluate',f:'sqrt(-1)'},{mode:'solve',f:'x^2+1',lower:'0',upper:'1'}]
    .map(input=>({connector:'math',operation:'calculate',caller:'agent',input,
      output:runInNewContext(source+'\nmain(input)',{input},{timeout:1000}),expect:'accept'}))
  const point = {series:'f',x:1,y:2,move:false}
  for(const preview of [[{...point,url:'somewhere'}],[{...point,x:1e13}],
      [{...point,series:'executable'}],[{series:'f',x:1,y:2}],Array(48).fill(point)]) {
    cases.push({...cases[0],output:{status:'ok',preview},expect:'deny'})
  }
  const file = join(dir,'chat.json')
  writeFileSync(file,JSON.stringify(cases))
  assert.equal(run('test','component',file).cases,cases.length)
  const copy = join(dir,'component')
  cpSync('component',copy,{recursive:true})
  for (const patch of [{fields:['graph']},{fields:['preview.url']},{action:'grapher'},
      {connector:'grapher',operation:'grapher'},{onOpen:'calculate'}]) {
    writeFileSync(join(copy,'views/functions.json'), JSON.stringify({...page,chat:[{...page.chat[0],...patch}]}))
    assert.throws(()=>run('validate',copy),e=>e.status===1 && JSON.parse(e.stderr).field.includes('/chat'))
  }
})
