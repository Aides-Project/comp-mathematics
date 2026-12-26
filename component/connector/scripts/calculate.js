// Pure calculation inside one bounded Aides runner invocation. Expressions
// are data. The same syntax tree feeds the display and interval evaluator.
const functions = ['sin', 'cos', 'tan', 'sqrt', 'abs', 'ln', 'exp']
const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/
const bins = 160

function reject(reason) { throw reason }

function number(text, error) {
  const value = Number(text)
  if (!Number.isFinite(value) || Math.abs(value) > 1e12 ||
      (value === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))) reject(error)
  return value
}

function parse(text, constant = false) {
  if (typeof text !== 'string' || text.length > (constant ? 64 : 192)) reject('syntax')
  const tokens = text.replace(/π/g, 'pi').match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-z]+|\S/g)
  if (!tokens) reject('syntax')
  if (tokens.length > 96) reject('budget')
  let cursor = 0
  function take(expected) {
    if (tokens[cursor++] !== expected) reject('syntax')
  }
  function node(op, left, right) {
    const height = 1 + Math.max(left?.height || 0, right?.height || 0)
    if (height > 12) reject('budget')
    return {op, left, right, height}
  }
  function expression(min, depth) {
    if (depth > 16) reject('budget')
    const op = tokens[cursor++]
    let item
    if (op === '(' || functions.includes(op)) {
      if (op !== '(') take('(')
      const inner = expression(0, depth + 1)
      take(')')
      item = op === '(' ? inner : node(op, inner)
    } else if (op === '-' || op === '+') {
      const inner = expression(3, depth + 1)
      item = op === '-' ? node('neg', inner) : inner
    } else if (op === 'pi' || op === 'e' || (!constant && (op === 'a' || op === 'x'))) {
      item = node(op)
    } else if (decimal.test(op)) {
      const value = number(op, 'range')
      item = {...node('number'), value, display:op}
    } else reject('syntax')

    for (;;) {
      const next = tokens[cursor]
      const priority = next === '^' ? 3 : next === '*' || next === '/' ? 2 : next === '+' || next === '-' ? 1 : -1
      if (priority < min) return item
      cursor++
      const right = expression(priority + (next === '^' ? 0 : 1), depth + 1)
      item = node(next, item, right)
    }
  }
  const tree = expression(0, 0)
  if (cursor !== tokens.length) reject('syntax')
  return tree
}

function tex(tree, outer = true) {
  const {op, left, right} = tree
  if (!left) return op === 'pi' ? '\\pi' : tree.display ?? op
  const l = tex(left)
  if (op === 'neg') return '-(' + l + ')'
  if (op === 'sqrt') return '\\sqrt{' + l + '}'
  if (op === 'abs') return '|' + l + '|'
  if (!right) return '\\' + op + '(' + l + ')'
  const r = tex(right)
  if (op === '^') return '(' + l + ')^{' + r + '}'
  if (op === '/') return '\\frac{' + l + '}{' + r + '}'
  const inner = l + (op === '*' ? ' \\cdot ' : ' ' + op + ' ') + r
  return outer ? '(' + inner + ')' : inner
}

// Evaluate both a single point and a whole sampling interval. Reject unsafe
// ranges conservatively so a pole between samples cannot become a crossing.
function span(lo, hi = lo) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || Math.max(Math.abs(lo), Math.abs(hi)) > 1e12) reject('domain')
  return [lo, hi]
}
// A product or quotient that underflows is not evidence of a root.
// Divide directly so small operands do not overflow a reciprocal first.
function combine(a, b, c, d, divide) {
  function pair(x, y) {
    const result = divide ? x/y : x*y
    if (result === 0 && x !== 0 && y !== 0) reject('range')
    return result
  }
  const u = pair(a,c), v = pair(a,d), w = pair(b,c), z = pair(b,d)
  return span(Math.min(u,v,w,z), Math.max(u,v,w,z))
}
function containsPhase(lo, hi, offset, period) {
  return Math.ceil((lo - offset) / period) <= Math.floor((hi - offset) / period)
}
function interval(t, x, parameter, cost) {
  if (--cost.left < 0) reject('budget')
  if (!t.left) {
    if (t.op === 'x') return x
    if (t.op === 'a') return span(parameter)
    if (t.op === 'pi') return span(Math.PI)
    if (t.op === 'e') return span(Math.E)
    return span(t.value)
  }
  const [a,b] = interval(t.left, x, parameter, cost)
  if (t.right) {
    const [c,d] = interval(t.right, x, parameter, cost)
    switch (t.op) {
      case '+': return span(a+c, b+d)
      case '-': return span(a-d, b-c)
      case '*': return combine(a,b,c,d,false)
      case '/':
        if (c <= 0 && d >= 0) reject('domain')
        return combine(a,b,c,d,true)
      case '^': {
        if (c !== d || !Number.isInteger(c) || Math.abs(c) > 16) reject('domain')
        if (a <= 0 && b >= 0 && c <= 0) reject('domain')
        const u = a**c, v = b**c
        if ((u === 0 && a !== 0) || (v === 0 && b !== 0)) reject('range')
        return span(c % 2 === 0 && a <= 0 && b >= 0 ? 0 : Math.min(u,v), Math.max(u,v))
      }
    }
  }
  switch (t.op) {
    case 'neg': return span(-b, -a)
    case 'sqrt': return span(Math.sqrt(a), Math.sqrt(b))
    case 'abs': return span(a <= 0 && b >= 0 ? 0 : Math.min(Math.abs(a),Math.abs(b)), Math.max(Math.abs(a),Math.abs(b)))
    case 'ln': return span(Math.log(a), Math.log(b))
    case 'exp':
      if (a < -700) reject('domain')
      return span(Math.exp(a), Math.exp(b))
    case 'tan':
      if (containsPhase(a,b,Math.PI/2,Math.PI) || Math.max(Math.abs(a),Math.abs(b)) > 1e6) reject('domain')
      if (a === b && a === Math.round(a/Math.PI) * Math.PI) return span(0)
      return span(Math.tan(a), Math.tan(b))
    case 'sin':
    case 'cos': {
      if (Math.max(Math.abs(a),Math.abs(b)) > 1e6) reject('domain')
      if (b - a > Math.PI/2) reject('resolution')
      const f = t.op === 'sin' ? Math.sin : Math.cos
      const peak = t.op === 'sin' ? Math.PI/2 : 0
      // Preserve exact grid endpoints expressed as multiples of pi. A loose
      // zero tolerance would turn small, nonzero constants into false roots.
      const zero = t.op === 'sin' ? 0 : Math.PI/2
      if (a === b && a === zero + Math.round((a-zero)/Math.PI) * Math.PI) return span(0)
      return span(containsPhase(a,b,peak-Math.PI,2*Math.PI) ? -1 : Math.min(f(a),f(b)),
                  containsPhase(a,b,peak,2*Math.PI) ? 1 : Math.max(f(a),f(b)))
    }
  }
  reject('syntax')
}

function build(text, a, cost) {
  const tree = parse(text)
  function value(x) {
    try { return interval(tree, [x,x], a, cost)[0] }
    catch (error) { if (error === 'domain') return null; throw error }
  }
  function safe(lo, hi, depth = 3) {
    try {
      interval(tree, [lo,hi], a, cost)
      return true
    } catch (error) {
      if (error === 'resolution') reject('budget')
      if (error !== 'domain') throw error
      if (!depth) return false
      const mid = (lo + hi) / 2
      return safe(lo,mid,depth-1) && safe(mid,hi,depth-1)
    }
  }
  return {value, safe, latex:tex(tree, false)}
}

function constant(text, cost) {
  const value = interval(parse(text, true), [0,0], 0, cost)[0]
  if (Math.abs(value) > 1e6) reject('range')
  return value
}

function draw(fn, xs, name) {
  const points = [], values = [], links = []
  for (const [i,x] of xs.entries()) {
    const y = fn.value(x)
    values.push(y)
    const link = i > 0 && values[i-1] !== null && y !== null && fn.safe(xs[i-1], x)
    links.push(link)
    if (y !== null) points.push(!link && points.length ? {x,y,move:true} : {x,y})
  }
  if (!points.length) reject('domain')
  const gaps = links.slice(1).includes(false)
  return {values, links, gaps, series:{name, style:'curve', points}}
}

// Report only isolated sampled zeros and sign crossings on continuous
// segments. Require convergence in x and check the actual residual.
function crossings(xs, f, g, first, second, output) {
  const markers = [], differences = first.values.map((y,i) => {
    const z = second ? second.values[i] : 0
    return y === null || z === null ? null : y - z
  })
  let residual = 0
  const linked = i => first.links[i] && (!second || second.links[i])
  function mark(x, y, difference) {
    if (markers.length >= 64) reject('budget')
    if (Math.abs(difference) > 1e-8) reject('budget')
    markers.push({x,y})
    residual = Math.max(residual, Math.abs(difference))
  }
  for (let i = 0; i < xs.length; i++) {
    const diff = differences[i]
    if (diff === null) continue
    if (diff === 0) {
      if ((linked(i) && differences[i-1] === 0) || (linked(i+1) && differences[i+1] === 0)) {
        output.coincident = true
      } else mark(xs[i], first.values[i], diff)
      continue
    }
    if (!linked(i) || differences[i-1] === 0 || (diff < 0) === (differences[i-1] < 0)) continue
    let lo = xs[i-1], hi = xs[i]
    let best = {x:lo, y:first.values[i-1], delta:differences[i-1]}
    if (Math.abs(diff) < Math.abs(best.delta)) best = {x:hi, y:first.values[i], delta:diff}
    for (let step = 0; step < 56; step++) {
      const x = (lo + hi) / 2
      if (x === lo || x === hi) break
      const y = f.value(x), z = g ? g.value(x) : 0
      if (y === null || z === null) reject('domain')
      const delta = y - z
      if (Math.abs(delta) < Math.abs(best.delta)) best = {x,y,delta}
      if (!delta) break
      if ((delta < 0) === (diff < 0)) hi = x
      else lo = x
    }
    mark(best.x, best.y, best.delta)
  }
  output.graph.intersections = markers
  output.roots = markers.map(point => point.x)
  if (markers.length) output.residual = residual
}

// Adaptive Simpson quadrature, seeded from the full checked grid. Each
// leaf spends its share of the absolute error target or refuses the result.
function integrate(f, xs, samples, output) {
  if (samples.gaps) reject('domain')
  // Compensate long sums and keep symmetric contributions paired, so
  // cancellation does not erase small terms of opposite-signed areas.
  let sum = 0, correction = 0, error = 0
  function add(value) {
    const next = sum + value
    correction += Math.abs(sum) >= Math.abs(value) ? (sum-next) + value : (value-next) + sum
    sum = next
  }
  const symmetric = xs[0] === -xs[bins]
  function checked(x) {
    const y = f.value(x)
    if (y === null) reject('domain')
    return y
  }
  function at(x) {
    return symmetric ? checked(x) + checked(-x) : checked(x)
  }
  function sample(i) {
    return symmetric ? samples.values[i] + samples.values[bins-i] : samples.values[i]
  }
  function refine(l, r, a, b, c, tolerance, depth) {
    const m = (l+r)/2
    const p = at((l+m)/2), q = at((m+r)/2)
    const coarse = (r-l) * ((a+c) + 4*b) / 6
    const fine = (r-l) * ((a+c) + 4*(p+q) + 2*b) / 12
    const delta = (fine - coarse) / 15
    if (Math.abs(delta) <= tolerance) {
      add(fine)
      add(delta)
      error += Math.abs(delta)
    } else {
      if (!depth || m === l || m === r) reject('budget')
      refine(l,m,a,p,b,tolerance/2,depth-1)
      refine(m,r,b,q,c,tolerance/2,depth-1)
    }
  }
  const start = symmetric ? bins/2 : 0
  for (let i = start; i < bins; i++) {
    const l = xs[i], r = xs[i+1]
    refine(l,r,sample(i),at((l+r)/2),sample(i+1),1e-8/(bins-start),36)
  }
  output.integral = span(sum + correction)[0]
  output.errorEstimate = error
}

// One summary row leaves 47 rows for the chart. Keep actual samples in
// source order. An omitted move must still break the displayed segment.
function preview(series) {
  const limit = Math.floor(47 / series.length)
  const rows = []
  for (const [index, item] of series.entries()) {
    const points = item.points
    const scatter = item.style === 'scatter'
    const name = scatter ? 'scatter' : index === 0 ? 'f' : 'g'
    const keep = new Set()
    if (points.length > limit) {
      // Keep both data ranges, including an isolated outlier in a scatter plot.
      for (const axis of ['x','y']) {
        let low = 0, high = 0
        for (let i = 1; i < points.length; i++) {
          if (points[i][axis] < points[low][axis]) low = i
          if (points[i][axis] > points[high][axis]) high = i
        }
        keep.add(low)
        keep.add(high)
      }
      const count = limit - keep.size
      for (let j = 0; j < count; j++) keep.add(Math.round(j * (points.length - 1) / (count - 1)))
    }
    let move = false
    for (const [i, point] of points.entries()) {
      if (point.move) move = true
      if (keep.size && !keep.has(i)) continue
      rows.push({series:name, x:point.x, y:point.y, move:!scatter && move})
      move = false
    }
  }
  return rows
}

function scatter(text) {
  if (typeof text !== 'string' || text.length > 8192 || !text.trim()) reject('pairs')
  const rows = text.trim().split(/\r?\n/)
  if (rows.length > 256) reject('budget')
  const points = rows.map(row => {
    const cells = row.split(',')
    if (cells.length !== 2) reject('pairs')
    const [x,y] = cells.map(cell => {
      const token = cell.trim()
      if (!decimal.test(token.replace(/^[+-]/,''))) reject('pairs')
      return number(token, 'pairs')
    })
    return {x,y}
  })
  const series = [{name:'(x, y)',style:'scatter',points}]
  const sample = preview(series)
  return {status:'ok',samples:points.length,graph:{series},scope:'n = ' + points.length,
    preview:sample,previewCount:sample.length}
}

// Keep numeric values and CSV samples at full precision. Short, separate
// labels avoid splitting a number halfway across a narrow result column.
function display(n) {
  const v = Number(n.toPrecision(9))
  return (Math.abs(v) >= 1e9 || (v !== 0 && Math.abs(v) < 1e-4))
    ? v.toExponential(5) : String(v)
}

function main(input) {
  try {
    const {mode, a = 1} = input
    if (mode === 'scatter') return scatter(input.points)
    if (!['evaluate','plot','solve','integrate'].includes(mode)) reject('syntax')
    if (!Number.isFinite(a) || Math.abs(a) > 10) reject('range')
    const cost = {left:200000}
    const f = build(input.f, a, cost)
    const output = {status:'ok', latex:'f(x) = ' + f.latex}
    if (mode === 'evaluate') {
      const x = constant(input.x ?? '0', cost)
      output.scope = 'x = ' + x + ', a = ' + a
      output.value = f.value(x)
      if (output.value === null) reject('domain')
      output.displayValue = display(output.value)
      return output
    }
    const lo = constant(input.lower, cost), hi = constant(input.upper, cost)
    if (hi - lo < 1e-7) reject('range')
    const xs = Array.from({length:bins+1}, (_,i) => i === bins ? hi :
      lo === -hi ? hi * ((i - bins/2)/(bins/2)) : lo + (hi-lo)*(i/bins))
    const first = draw(f, xs, 'f(x)')
    output.graph = {xRange:[lo,hi],series:[first.series]}
    if (first.gaps) output.gaps = true
    if (mode === 'plot' && input.g?.trim()) {
      const g = build(input.g, a, cost), second = draw(g, xs, 'g(x)')
      output.comparison = 'g(x) = ' + g.latex
      output.graph.series.push(second.series)
      if (second.gaps) output.gaps = true
      crossings(xs, f, g, first, second, output)
    }
    if (mode === 'solve') crossings(xs, f, null, first, null, output)
    if (mode === 'integrate') integrate(f, xs, first, output)
    if (output.roots) {
      output.displayRoots = output.roots.map(display)
      output.rootSummary = output.displayRoots.join(', ') || '—'
    }
    if (output.residual !== undefined) output.displayResidual = display(output.residual)
    if (output.integral !== undefined) {
      output.displayIntegral = display(output.integral)
      output.displayError = display(output.errorEstimate)
      output.integralEstimate = '≈ ' + output.displayIntegral + ', ε ≈ ' + output.displayError
    }
    output.samples = output.graph.series.reduce((n,s) => n + s.points.length, 0)
    output.scope = 'x ∈ [' + lo + ', ' + hi + '], a = ' + a + ', n = ' + output.samples
    output.preview = preview(output.graph.series)
    output.previewCount = output.preview.length
    return output
  } catch (error) {
    if (!['syntax','range','domain','budget','pairs'].includes(error)) throw error
    return {status:error, [error]:true}
  }
}
