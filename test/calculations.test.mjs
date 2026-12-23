import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext, runInContext} from 'node:vm'
import {spawnSync} from 'node:child_process'

const read = path => readFileSync(new URL(path, import.meta.url),'utf8')
const source = read('../component/connector/scripts/calculate.js')
const compare = JSON.parse(read('./fixtures/compare.json')).input
const runner = process.env.AIDES_COMPONENT_RUNNER
function calculate(input) {
  if (runner) {
    const result = spawnSync(runner, [], {input:JSON.stringify({source,input})+'\n',encoding:'utf8',timeout:3000})
    assert.equal(result.status,0)
    assert.equal(result.stdout[0],'=')
    return JSON.parse(result.stdout.slice(1))
  }
  const context = createContext({input}, {codeGeneration:{strings:false,wasm:false}})
  return structuredClone(runInContext(source+'\nmain(input)', context, {timeout:1000}))
}
const evaluate = (f,x='0',a=1) => calculate({mode:'evaluate',f,x,a})
const interval = (mode,f,lower='-1',upper='1') => calculate({mode,f,lower,upper})
const close = (actual,expected,tolerance=1e-10) => assert.ok(Math.abs(actual-expected) < tolerance, actual+' ≠ '+expected)

test('Fixed real grammar has conventional precedence and bounded, generated TeX', () => {
  close(evaluate('-2^2+2^-2').value,-3.75)
  close(evaluate('2^3^2').value,512)
  close(evaluate('a*(sqrt(x)+abs(-2))','9',0.5).value,2.5)
  close(evaluate('ln(e)+exp(0)+sin(π/2)+cos(0)+tan(pi/4)').value,5)
  close(evaluate('.5e+1 / 2').value,2.5)
  assert.equal(evaluate('sqrt(x^2)/pi','-2').latex, 'f(x) = \\frac{\\sqrt{(x)^{2}}}{\\pi}')
})
test('Expressions cannot address code, host objects or unlisted functions', () => {
  for (const text of ['globalThis','this','constructor(1)','__proto__','x.constructor','sdk.log(1)','1;2',
                      'Math.sin(x)','\\input{x}','x=2','x[0]','x//2','x**2','2x','min(1,2)','(1','2)','1e+','']) {
    assert.equal(evaluate(text).status,'syntax',text)
  }
  assert.equal(evaluate('x','x').status,'syntax')
  assert.equal(evaluate('x','a').status,'syntax')
  assert.equal(evaluate('1e9999').status,'range')
})
test('Domain errors and poles never emit non-finite numbers', () => {
  for (const text of ['sqrt(-1)','ln(0)','1/0','tan(pi/2)','1/sin(pi)','0^0','2^17','2^0.5','exp(1000)']) {
    assert.deepEqual(evaluate(text),{status:'domain',domain:true})
  }
})
test('Two trigonometric intersections survive the native graph projection', () => {
  const result = calculate(compare)
  assert.equal(result.status,'ok')
  assert.equal(result.samples,322)
  assert.ok(JSON.stringify(result).length<20000)
  assert.equal(result.graph.series.length,2)
  assert.deepEqual(result.graph.xRange,[0,2*Math.PI])
  assert.equal(result.graph.intersections.length,2)
  for (const [i,{x,y}] of result.graph.intersections.entries()) {
    close(x,Math.PI/4+i*Math.PI)
    close(y,Math.sin(x))
    close(y,Math.cos(x))
  }
  assert.ok(result.residual<1e-12)
  const scaled = calculate({...compare,a:2})
  close(scaled.roots[0],Math.atan(0.5))
  assert.equal(calculate({...compare,g:compare.f}).coincident,true)
})
test('Sampled poles and hidden singularities break paths, never roots', () => {
  for (const [f,pole] of [['1/x',0],['1/(x-0.017)',0.017],['1/(x-0.017)^2',0.017],
                          ['tan(2*x)',Math.PI/4],['1/sin(x-0.017)',0.017]]) {
    const result = interval('solve',f)
    assert.equal(result.gaps,true, f)
    const points = result.graph.series[0].points
    const next = points.find(point=>point.x>pole)
    assert.ok(next.move,f)
    assert.ok(!result.roots.some(x=>Math.abs(x-pole)<0.01),f)
    assert.equal(interval('integrate',f).status,'domain',f)
  }
  assert.equal(interval('plot','sqrt(x)').graph.series[0].points[0].x,0)
})
test('Sign brackets converge and no sampled solution is distinct from undefined', () => {
  const roots = interval('solve','x^2-2','-2','2').roots
  assert.equal(roots.length,2)
  close(roots[0],-Math.SQRT2)
  close(roots[1],Math.SQRT2)
  assert.deepEqual(interval('solve','sin(x)','0','pi').roots,[0,Math.PI])
  assert.deepEqual(interval('solve','x^2+1').roots,[])
  assert.deepEqual(interval('solve','1e-19').roots,[])
  assert.equal(interval('solve','sqrt(-1)').status,'domain')
})
test('Adaptive estimates track known integrals', () => {
  for (const [f,hi,answer] of [['sin(x)','pi',2],['sqrt(x)','1',2/3],['exp(x)','1',Math.E-1],
                                ['x^2','1',1/3],['1/(1+x^2)','1',Math.PI/4]]) {
    const result = interval('integrate',f,'0',hi)
    assert.equal(result.status,'ok', f)
    close(result.integral,answer,1e-8)
    assert.ok(result.errorEstimate <= 1e-8)
  }
})
test('Scatter accepts numeric pairs only and never joins points', () => {
  const scatter = points => calculate({mode:'scatter',points})
  assert.deepEqual(scatter('-2, 1\r\n3.0,+2.5').graph.series[0],
    {name:'(x, y)',style:'scatter',points:[{x:-2,y:1},{x:3,y:2.5}]})
  for(const text of ['1,2,3','2,','1,NaN','3,=1+1','1,1e99','','1,2\n\n3,4']) assert.equal(scatter(text).status,'pairs')
  assert.equal(scatter('1,2\n'.repeat(256)).samples,256)
  assert.equal(scatter('1,2\n'.repeat(257)).status,'budget')
})
test('Size, recursion, resolution, sample and time bounds stop large requests', () => {
  assert.equal(evaluate('x'.repeat(100000)).status,'syntax')
  assert.equal(evaluate('('.repeat(20)+'x'+')'.repeat(20)).status,'budget')
  assert.equal(evaluate('x+'.repeat(13)+'x').status,'budget')
  assert.equal(interval('solve','sin(2000*x)').status,'budget')
  assert.equal(interval('plot','x','2','1').status,'range')
  assert.equal(interval('plot','x','0','1e-10').status,'range')
  assert.equal(interval('integrate','exp(20*x)','0','1').status,'budget')
})

test('Narrow result labels preserve the full underlying coordinates and estimates', () => {
  const result = calculate(compare)
  assert.equal(result.latex,'f(x) = a \\cdot \\sin(x)')
  assert.equal(result.roots[0],result.graph.intersections[0].x)
  assert.equal(result.displayRoots[0],'0.785398163')
  assert.ok(result.displayResidual.length<=12)
  const integral = interval('integrate','sin(x)','0','pi')
  assert.equal(integral.displayIntegral,'2')
  assert.ok(integral.displayError.length<=12)
  assert.equal(evaluate('1/3').displayValue,'0.333333333')
})

test('Symmetric integration preserves small contributions and rejects discontinuities', () => {
  for (const [f,answer] of [['1e10*x',0], ['1e10*x+1',2], ['1e11',2e11], ['x^2+x^3',2/3], ['abs(x)',1]]) {
    const result = interval('integrate',f)
    assert.equal(result.status,'ok', f)
    close(result.integral,answer,1e-8)
    assert.ok(result.errorEstimate <= 1e-8)
  }
  assert.equal(interval('integrate','1/x').status,'domain')
  assert.equal(interval('integrate','1/(x+0.017)').status,'domain')
})

test('Underflow cannot manufacture zeros or scatter points', () => {
  for (const f of ['1e-200*1e-200','1e-320/1e10','1e-100^4']) {
    assert.deepEqual(interval('solve',f),{status:'range',range:true},f)
  }
  assert.equal(evaluate('1e-320/1e-320').value,1)
  assert.equal(evaluate('0*1e-320').value,0)
  for (const points of ['1e-324,5','1,-1e-400','1,1e999']) {
    assert.deepEqual(calculate({mode:'scatter',points}),{status:'pairs',pairs:true})
  }
  assert.equal(calculate({mode:'scatter',points:'-0e-400,0'}).status,'ok')
})
