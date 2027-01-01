// Tłumacz JavaScript → Luau dla fizyki PEAKLINE. Roblox dostaje dzięki niemu dokładnie ten sam kod co gra w przeglądarce, a nie osobną, ręcznie pisaną kopię.
// Obsługuje podzbiór języka użyty w src/phys, player.js, butter.js itd. Tablice zostają liczone od zera (pole `length`), null i undefined to nil.
import { parse } from 'acorn';

const KW = new Set('and break do else elseif end false for function if in local nil not or repeat return then true until while continue'.split(' ')), id = (n) => (KW.has(n) ? n + '_' : n.replace(/\$/g, '_S')), key = (n) => (/^[A-Za-z_]\w*$/.test(n) && !KW.has(n) ? '.' + n : `[${JSON.stringify(n)}]`), fkey = (n) => (/^[A-Za-z_]\w*$/.test(n) && !KW.has(n) ? n : `[${JSON.stringify(n)}]`);
const MATH = { abs: 'math.abs', sin: 'math.sin', cos: 'math.cos', tan: 'math.tan', asin: 'math.asin', acos: 'math.acos', atan: 'math.atan', atan2: 'math.atan2', sqrt: 'math.sqrt', exp: 'math.exp', floor: 'math.floor', ceil: 'math.ceil', sign: 'math.sign', max: 'math.max', min: 'math.min', hypot: '_hypot', round: '_round', log: 'math.log', trunc: '_trunc', random: 'math.random', imul: 'JS.imul', log2: 'JS.log2', log10: 'math.log10', cbrt: 'JS.cbrt', fround: '' };
const BOOLCALL = new Set(['has', 'some', 'every', 'includes', 'isFinite', 'isArray', 'startsWith', 'endsWith']);

export function translate(src, { file = '?', req = (m) => m, patch = [], only = null, head = false, skip = [], natives = {}, drop = {} } = {}) {
  for (const [a, b] of patch) { if (!(a instanceof RegExp ? a.test(src) : src.includes(a))) throw new Error(`${file}: brak miejsca do poprawki: ${String(a).slice(0, 80)}`); src = src.replace(a, () => b); }
  const ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); let out = [], ind = 0, tmp = 0; const hoisted = [], exportsL = [], used = new Set();
  const fail = (n, m) => { throw new Error(`${file}:${n.loc?.start.line}: ${m} (${n.type})\n${src.slice(n.start, Math.min(n.end, n.start + 160))}`); };
  const emit = (s) => out.push('\t'.repeat(ind) + s), t = () => `_${++tmp}`;
  const capture = (fn) => { const o = out; out = []; const r = fn(); const b = out; out = o; return [b, r]; }, push = (b) => out.push(...b);

  // -------------------------------------------------------------- typy: tyle, ile trzeba do logiki
  const isBool = (n) => { switch (n?.type) { case 'Literal': return typeof n.value === 'boolean'; case 'UnaryExpression': return n.operator === '!' || n.operator === 'delete'; case 'BinaryExpression': return /^([<>]=?|[!=]==?|in|instanceof)$/.test(n.operator); case 'LogicalExpression': return n.operator !== '??' && isBool(n.left) && isBool(n.right); case 'ConditionalExpression': return isBool(n.consequent) && isBool(n.alternate); case 'CallExpression': return n.callee.type === 'MemberExpression' && !n.callee.computed && BOOLCALL.has(n.callee.property.name); case 'ParenthesizedExpression': return isBool(n.expression); } return false; };
  const isStr = (n) => { switch (n?.type) { case 'Literal': return typeof n.value === 'string'; case 'TemplateLiteral': return true; case 'BinaryExpression': return n.operator === '+' && (isStr(n.left) || isStr(n.right)); case 'ConditionalExpression': return isStr(n.consequent) || isStr(n.alternate); case 'LogicalExpression': return isStr(n.right); case 'CallExpression': return n.callee.type === 'MemberExpression' && ['join', 'toFixed', 'toUpperCase', 'toLowerCase', 'padStart'].includes(n.callee.property.name) || n.callee.name === 'String'; } return false; };
  /** Obiekt zawsze prawdziwy, gdy istnieje: porównanie z nil nie jest potrzebne, ale liczby 0 i puste napisy w JS są fałszem. */
  const isObj = (n) => ['ObjectExpression', 'ArrayExpression', 'ArrowFunctionExpression', 'FunctionExpression', 'NewExpression'].includes(n?.type);
  const isNum = (n) => { switch (n?.type) { case 'Literal': return typeof n.value === 'number'; case 'BinaryExpression': return /^([-*/%]|\*\*|[|&^]|<<|>>>?)$/.test(n.operator); case 'UnaryExpression': return n.operator === '-' || n.operator === '+'; case 'CallExpression': return n.callee.type === 'MemberExpression' && n.callee.object.name === 'Math'; } return false; };
  const simple = (s) => /^-?[\w.]+$/.test(s) || /^"[^"]*"$/.test(s), atom = (s) => /^[A-Za-z_]\w*$/.test(s);
  const constLit = (n) => n && ((n.type === 'Literal' && !n.regex) || (n.type === 'UnaryExpression' && n.operator === '-' && n.argument.type === 'Literal') || (n.type === 'ArrayExpression' && n.elements.every(constLit)));
  const spill = (s) => { if (simple(s) && !s.includes('.')) return s; const v = t(); emit(`local ${v} = ${s}`); return v; };

  /** Kilka wyrażeń po kolei; gdy późniejsze wymaga instrukcji, wcześniejsze trafiają do zmiennych, żeby kolejność się nie zmieniła. */
  function list(nodes, f = expr) {
    const parts = nodes.map((n) => capture(() => f(n))), res = []; let last = -1; parts.forEach(([b], i) => { if (b.length) last = i; });
    parts.forEach(([b, s], i) => { push(b); res.push(i < last && !constLit(nodes[i].value?.type ? nodes[i].value : nodes[i]) && !fixed(nodes[i]) ? (() => { const v = t(); emit(`local ${v} = ${s}`); return v; })() : s); }); return res;
  }
  const fixed = (n) => n.type === 'ThisExpression' || (n.type === 'Identifier' && consts.has(n.name)); const consts = new Set();
  (function scan(n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(scan); if (n.type === 'VariableDeclaration' && n.kind === 'const') for (const d of n.declarations) if (d.id.type === 'Identifier') consts.add(d.id.name); for (const k in n) if (k !== 'loc' && typeof n[k] === 'object') scan(n[k]); })(ast);
  (function scan2(n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(scan2); if (n.type === 'VariableDeclaration' && n.kind !== 'const') for (const d of n.declarations) if (d.id.type === 'Identifier') consts.delete(d.id.name); for (const k in n) if (k !== 'loc' && typeof n[k] === 'object') scan2(n[k]); })(ast);

  // -------------------------------------------------------------- WARUNKI
  function cond(n) {
    if (n.type === 'UnaryExpression' && n.operator === '!') return `(not ${cond(n.argument)})`;
    if (n.type === 'LogicalExpression' && n.operator !== '??') {
      const a = cond(n.left), [b, s] = capture(() => cond(n.right)); if (!b.length) return `(${a} ${n.operator === '&&' ? 'and' : 'or'} ${s})`;
      const v = t(); emit(`local ${v} = ${a}`); emit(`if ${n.operator === '&&' ? '' : 'not '}${v} then`); ind++; push(b.map((l) => '\t' + l)); emit(`${v} = ${s}`); ind--; emit('end'); return v;
    }
    if (isBool(n)) return expr(n); if (isObj(n)) return 'true'; const s = expr(n); if (isStr(n) || isNum(n)) return isNum(n) ? `(${s} ~= 0)` : `(${s} ~= "")`; return `_T(${s})`;
  }
  const num = (n, s) => (isBool(n) ? `(if ${s} then 1 else 0)` : s);

  // -------------------------------------------------------------- WYRAŻENIA
  const store = (n, s) => { if (n.type === 'Identifier') emit(`${id(n.name)} = ${s}`); else if (n.type === 'MemberExpression') emit(`${target(n)} = ${s}`); else if (n.type === 'ArrayPattern' || n.type === 'ObjectPattern') unpackTo(n, s, false); else fail(n, 'cel przypisania'); };
  function target(n) { if (!n.computed) { const o = wrapCall(expr(n.object), n.object); return o + (n.property.name === 'length' ? '.length' : key(n.property.name)); } const [o, k] = list([n.object, n.property]); return `${wrapCall(o, n.object)}[${k}]`; }
  const wrapCall = (s, n) => (['ArrayExpression', 'ObjectExpression', 'TemplateLiteral', 'Literal', 'ArrowFunctionExpression'].includes(n.type) || s.startsWith('if ') || s.startsWith('-') ? `(${s})` : s);
  function branch(test, yes, no) { // wartość zależna od warunku, gdy gałęzie potrzebują instrukcji
    const [b1, s1] = capture(() => { ind++; const s = yes(); ind--; return s; }), [b2, s2] = capture(() => { ind++; const s = no(); ind--; return s; }); if (!b1.length && !b2.length) return `(if ${test} then ${s1} else ${s2})`;
    const v = t(); emit(`local ${v}`); emit(`if ${test} then`); push(b1); ind++; emit(`${v} = ${s1}`); ind--; emit('else'); push(b2); ind++; emit(`${v} = ${s2}`); ind--; emit('end'); return v;
  }
  function expr(n) {
    switch (n.type) {
      case 'Literal': if (n.value === null) return 'nil'; if (typeof n.value === 'string') return JSON.stringify(n.value).replace(/\\u([0-9a-f]{4})/g, '\\u{$1}'); if (n.regex) fail(n, 'wyrażenie regularne'); return typeof n.value === 'number' ? String(n.value) : n.raw;
      case 'Identifier': if (n.name === 'undefined') return 'nil'; if (n.name === 'Infinity') return 'math.huge'; if (n.name === 'NaN') return '(0/0)'; if (n.name === 'Boolean') { return '_T'; } used.add(n.name); return id(n.name);
      case 'ThisExpression': return 'self';
      case 'TemplateLiteral': { const q = list(n.expressions), p = []; n.quasis.forEach((s, i) => { if (s.value.cooked) p.push(JSON.stringify(s.value.cooked)); if (i < q.length) p.push(isStr(n.expressions[i]) ? q[i] : `tostring(${q[i]})`); }); return p.length ? `(${p.join(' .. ')})` : '""'; }
      case 'ArrayExpression': {
        if (n.elements.some((e) => e?.type === 'SpreadElement')) { const s = list(n.elements.map((e) => (e.type === 'SpreadElement' ? e.argument : e))); return `JS.concat(${n.elements.map((e, i) => (e.type === 'SpreadElement' ? s[i] : `_arr({[0] = ${s[i]}, length = 1})`)).join(', ')})`; }
        const s = list(n.elements); return s.length ? `_arr({[0] = ${s.join(', ')}, length = ${s.length}})` : '_arr({length = 0})';
      }
      case 'ObjectExpression': return object(n);
      case 'ArrowFunctionExpression': case 'FunctionExpression': return fn(n, false);
      case 'UnaryExpression': {
        if (n.operator === '!') return `(not ${cond(n.argument)})`; if (n.operator === 'delete') { emit(`${target(n.argument)} = nil`); return 'true'; } const s = expr(n.argument);
        if (n.operator === '-') return n.argument.type === 'Literal' ? `-${s}` : `(-${num(n.argument, s)})`; if (n.operator === '+') return isBool(n.argument) ? num(n.argument, s) : `JS.num(${s})`; if (n.operator === 'typeof') return `JS.typeof(${s})`; if (n.operator === 'void') return 'nil'; if (n.operator === '~') return `bit32.bnot(${s})`; return fail(n, 'operator');
      }
      case 'BinaryExpression': {
        const [a, b] = list([n.left, n.right]), o = n.operator; if (o === '===' || o === '==') return `(${a} == ${b})`; if (o === '!==' || o === '!=') return `(${a} ~= ${b})`; if (/^[<>]=?$/.test(o)) return `(${num(n.left, a)} ${o} ${num(n.right, b)})`;
        if (o === '+' && (isStr(n.left) || isStr(n.right))) return `(${isStr(n.left) ? a : `tostring(${a})`} .. ${isStr(n.right) ? b : `tostring(${b})`})`; if (o === '**') return `(${a} ^ ${b})`; if (o === '%') return `math.fmod(${a}, ${b})`;
        if (o === 'in') return `(${b}[${a}] ~= nil)`; if (o === 'instanceof') return `JS.is(${a}, ${b})`; if (o === '|' && b === '0') return `_trunc(${a})`; const bits = { '|': 'bor', '&': 'band', '^': 'bxor', '<<': 'lshift', '>>': 'arshift', '>>>': 'rshift' }; if (bits[o]) return `JS.${bits[o]}(${a}, ${b})`; return `(${num(n.left, a)} ${o} ${num(n.right, b)})`;
      }
      case 'LogicalExpression': {
        if (isBool(n)) return cond(n); const [b2] = capture(() => expr(n.right)); let a = expr(n.left); if (!atom(a) || b2.length) { if (!(simple(a) && !b2.length)) { const v = t(); emit(`local ${v} = ${a}`); a = v; } }
        if (n.operator === '??') return branch(`${a} ~= nil`, () => a, () => expr(n.right)); const test = isBool(n.left) ? a : isNum(n.left) ? `${a} ~= 0` : `_T(${a})`; return n.operator === '&&' ? branch(test, () => expr(n.right), () => a) : branch(test, () => a, () => expr(n.right));
      }
      case 'ConditionalExpression': { const c = cond(n.test); return branch(c, () => expr(n.consequent), () => expr(n.alternate)); }
      case 'AssignmentExpression': return assign(n, true);
      case 'UpdateExpression': { let g = target2(n.argument); const o = n.operator[0]; if (n.prefix) { emit(`${g} = ${g} ${o} 1`); return g; } const v = t(); emit(`local ${v} = ${g}`); emit(`${g} = ${v} ${o} 1`); return v; }
      case 'SequenceExpression': for (const e of n.expressions.slice(0, -1)) exprStmt(e); return expr(n.expressions.at(-1));
      case 'MemberExpression': return member(n);
      case 'ChainExpression': return chain(n.expression);
      case 'CallExpression': return call(n);
      case 'NewExpression': return create(n);
      case 'ClassExpression': { const v = t(); klass(n, v); return v; }
    } return fail(n, 'nieobsługiwane wyrażenie');
  }
  const target2 = (n) => { if (n.type === 'Identifier') return id(n.name); if (!n.computed) { let o = expr(n.object); if (!/^[\w.]+$/.test(o)) { const v = t(); emit(`local ${v} = ${o}`); o = v; } return o + key(n.property.name); } let [o, k] = list([n.object, n.property]); if (!/^[\w.]+$/.test(o)) { const v = t(); emit(`local ${v} = ${o}`); o = v; } if (!simple(k)) { const v = t(); emit(`local ${v} = ${k}`); k = v; } return `${o}[${k}]`; };
  function member(n) {
    const o = n.object; if (o.type === 'Identifier' && !n.computed) { if (o.name === 'Math') { const k = { PI: 'math.pi', E: '2.718281828459045', SQRT2: '1.4142135623730951', LN2: '0.6931471805599453', SQRT1_2: '0.7071067811865476' }[n.property.name]; return k || MATH[n.property.name] || fail(n, 'Math'); } if (o.name === 'Number') return { MAX_VALUE: '1e308', EPSILON: '2.220446049250313e-16' }[n.property.name] || fail(n, 'Number'); }
    return n.computed ? target(n) : wrapCall(expr(o), o) + key(n.property.name);
  }
  /** a?.b, a?.(x), a?.b(x): dalej liczy się tylko wtedy, gdy początek istnieje. */
  function chain(n) {
    const inner = (m) => (m.type === 'MemberExpression' ? m.object : m.callee); let q = n; while (q && !q.optional) { q = inner(q); if (!q || !['MemberExpression', 'CallExpression'].includes(q.type)) fail(n, 'łańcuch'); }
    if (q.type === 'CallExpression' && q.callee.type === 'MemberExpression' && !q.callee.computed) { // metoda, której może nie być
      let o = expr(q.callee.object.type === 'ChainExpression' ? q.callee.object : q.callee.object); if (!/^[\w.]+$/.test(o)) { const v = t(); emit(`local ${v} = ${o}`); o = v; } const k = key(q.callee.property.name); return branch(`${o}${k}`, () => rest(n, q, `${o}:${q.callee.property.name}(${args(q.arguments)})`), () => 'nil'); }
    const base = inner(q); let o = base.type === 'MemberExpression' && hasOpt(base) ? chain(base) : expr(base); if (!atom(o)) { const v = t(); emit(`local ${v} = ${o}`); o = v; }
    return branch(`${o} ~= nil`, () => { if (q.type === 'MemberExpression') { const par = up(n, q); if (par && par.type === 'CallExpression') return rest(n, par, `${o}:${q.property.name}(${args(par.arguments)})`); return rest(n, q, q.computed ? `${o}[${expr(q.property)}]` : o + key(q.property.name)); } return rest(n, q, `${o}(${args(q.arguments)})`); }, () => 'nil');
  }
  const hasOpt = (n) => { while (n && ['MemberExpression', 'CallExpression'].includes(n.type)) { if (n.optional) return true; n = n.type === 'MemberExpression' ? n.object : n.callee; } return false; };
  const up = (top, n) => { let q = top, p = null; while (q !== n) { p = q; q = q.type === 'MemberExpression' ? q.object : q.callee; } return p; };
  /** Reszta łańcucha (od `q` na zewnątrz do `top`) doklejona do gotowego wyrażenia. */
  function rest(top, q, s) { const path = []; let p = top; while (p !== q) { path.unshift(p); p = p.type === 'MemberExpression' ? p.object : p.callee; } for (let i = 0; i < path.length; i++) { const m = path[i]; if (m.type === 'MemberExpression') { const nx = path[i + 1]; if (nx?.type === 'CallExpression' && !m.computed) { s = `${s}:${m.property.name}(${args(nx.arguments)})`; i++; } else s += m.computed ? `[${expr(m.property)}]` : key(m.property.name); } else s = `${s}(${args(m.arguments)})`; } return s; }
  const args = (a) => { if (!a.length) return ''; return list(merged(a), (x) => (x.type === 'SpreadElement' ? `JS.unpack(${expr(x.argument)})` : expr(x))).join(', '); };

  /** f(a, ...b, c): jedna lista argumentów zamiast rozwijania w środku. */
  const merged = (a) => (a.length > 1 && a.some((x) => x.type === 'SpreadElement') ? [{ type: 'SpreadElement', argument: { type: 'ArrayExpression', elements: a }, start: a[0].start, end: a.at(-1).end, loc: a[0].loc }] : a);
  function call(n) {
    n.arguments = merged(n.arguments); const c = n.callee; if (hasOpt(n)) return chain(n);
    if (c.type === 'MemberExpression' && !c.computed) {
      const o = c.object, m = c.property.name; if (o.type === 'Identifier') {
        if (o.name === 'Math') { if (m === 'pow') { const [a, b] = list(n.arguments); return `(${a} ^ ${b})`; } if (m === 'max' || m === 'min') { const s = list(n.arguments, (x) => (x.type === 'SpreadElement' ? `JS.unpack(${expr(x.argument)})` : num(x, expr(x)))); return `math.${m}(${s.join(', ')})`; } if (m === 'hypot' && n.arguments.length === 3) return `_hypot3(${args(n.arguments)})`; return `${MATH[m] ?? fail(n, 'Math')}(${args(n.arguments)})`; }
        if (o.name === 'Object' && m === 'assign') return objectAssign(n, true); if (['Object', 'Array', 'Number'].includes(o.name)) return `JS.${m}(${args(n.arguments)})`; if (o.name === 'performance') return 'JS.now()';
      }
      const [a, ...b] = list([o, ...n.arguments], (x) => (x.type === 'SpreadElement' ? `JS.unpack(${expr(x.argument)})` : expr(x))); if (o.type === 'Super') return fail(n, 'super'); return KW.has(m) ? fail(n, 'słowo kluczowe') : `${isStr(o) ? `JS.str(${a})` : wrapCall(a, o)}:${m}(${b.join(', ')})`;
    }
    if (c.type === 'Super') return `${superName}.ctor(self${n.arguments.length ? ', ' + args(n.arguments) : ''})`;
    if (c.type === 'Identifier' && c.name === 'String') return `tostring(${args(n.arguments)})`; if (c.type === 'Identifier' && c.name === 'Number') return `tonumber(${args(n.arguments)})`;
    const [f, ...a] = list([c, ...n.arguments], (x) => (x.type === 'SpreadElement' ? `JS.unpack(${expr(x.argument)})` : expr(x))); return c.type === 'MemberExpression' ? `${f}(${[wrapCall(expr(c.object), c.object), ...a].join(', ')})` : `${/Function/.test(c.type) ? `(${f})` : f}(${a.join(', ')})`;
  }
  function create(n) { const c = n.callee, name = c.type === 'MemberExpression' ? c.property.name : c.name; if (/^(Float(32|64)|Uint(8|16|32)|Int(8|16|32))(Clamped)?Array$/.test(name)) return `JS.typed(${args(n.arguments)})`; if (name === 'Map' || name === 'Set') return `JS.${name}.new(${args(n.arguments)})`; if (name === 'Array') return `JS.typed(${args(n.arguments)}, nil)`; return `${expr(c)}.new(${args(n.arguments)})`; }

  function object(n) {
    if (n.properties.some((p) => p.type === 'SpreadElement')) { const v = t(); emit(`local ${v} = {}`); for (const p of n.properties) if (p.type === 'SpreadElement') emit(`JS.assign(${v}, ${expr(p.argument)})`); else { const [k, s] = prop(p); emit(`${v}${k.startsWith('[') ? k : '.' + k} = ${s}`); } return v; }
    const keys = n.properties.map((p) => (p.computed ? null : p.key.type === 'Literal' && typeof p.key.value === 'number' ? `[${p.key.value}]` : fkey(p.key.name ?? String(p.key.value)))), s = list(n.properties, (p) => (p.computed ? fail(p, 'klucz wyliczany') : propVal(p))); return `{${s.map((v, i) => `${keys[i]} = ${v}`).join(', ')}}`;
  }
  const prop = (p) => { const k = p.computed ? `[${expr(p.key)}]` : fkey(p.key.name ?? String(p.key.value)); if (!p.computed && p.key.type === 'Literal' && typeof p.key.value === 'number') return [`[${p.key.value}]`, propVal(p)]; return [k, propVal(p)]; };
  const propVal = (p) => (/Function/.test(p.value.type) ? fn(p.value, true) : expr(p.value));
  /** Object.assign z literałem: pola ustawiane wprost, bo nil w tabeli Luau by znikło i stara wartość by została. */
  function objectAssign(n, value) {
    let [o, ...src2] = n.arguments; let g = expr(o); if (!atom(g) && !(g === 'self')) { const v = t(); emit(`local ${v} = ${g}`); g = v; }
    for (const s of src2) {
      if (s.type !== 'ObjectExpression') { emit(`JS.assign(${g}, ${expr(s)})`); continue; } const vals = []; let run = [];
      for (const p of s.properties) { if (p.type === 'SpreadElement') { const v = expr(p.argument); vals.push([null, v]); continue; } if (p.kind === 'get') fail(p, 'getter'); const k = p.computed ? `[${spill(expr(p.key))}]` : key(p.key.name ?? String(p.key.value)), lit = constLit(p.value) && p.value.type !== 'ArrayExpression'; let v = propVal(p); if (!lit && !/^(_arr\(\{length = 0\}\)|\{\}|nil|function)/.test(v) && !(p.value.type === 'Identifier' && consts.has(p.value.name))) { const w = t(); emit(`local ${w} = ${v}`); v = w; } vals.push([k, v]); }
      for (const [k, v] of vals) emit(k === null ? `JS.assign(${g}, ${v})` : `${g}${k} = ${v}`);
    } return g;
  }
  function assign(n, value) {
    const L = n.left, o = n.operator; if (o === '=') {
      if (L.type === 'ArrayPattern' && n.right.type === 'ArrayExpression' && !value) { const r = list(n.right.elements), v = r.map((s) => { const w = t(); emit(`local ${w} = ${s}`); return w; }); L.elements.forEach((e, i) => e && store(e, v[i])); return 'nil'; }
      if (L.type === 'ArrayPattern' || L.type === 'ObjectPattern') { const v = spill(expr(n.right)); unpackTo(L, v, false); return v; }
      if (L.type === 'MemberExpression' && !L.computed && L.property.name === 'length') { const ob = expr(L.object); emit(`JS.setLength(${ob}, ${expr(n.right)})`); return 'nil'; }
      const isFn = /Function/.test(n.right.type) && L.type === 'MemberExpression', f = (x) => (isFn ? fn(x, true) : expr(x));
      if (L.type === 'Identifier') { const s = f(n.right); emit(`${id(L.name)} = ${s}`); return id(L.name); }
      if (!value) { const g = L.computed ? null : target2(L); const [b, s] = capture(() => f(n.right)); if (g) { push(b); emit(`${g} = ${s}`); return 'nil'; } push(b); const [ob, k] = list([L.object, L.property]); emit(`${wrapCall(ob, L.object)}[${k}] = ${s}`); return 'nil'; }
      const g = target2(L); let s = f(n.right); if (!simple(s) || s.includes('.')) { const v = t(); emit(`local ${v} = ${s}`); s = v; } emit(`${g} = ${s}`); return s;
    }
    const g = target2(L); if (['||=', '&&=', '??='].includes(o)) { const test = o === '??=' ? `${g} == nil` : o === '||=' ? `not _T(${g})` : `_T(${g})`; emit(`if ${test} then`); ind++; store2(g, /Function/.test(n.right.type) ? fn(n.right, true) : expr(n.right)); ind--; emit('end'); return g; }
    const op = o.slice(0, -1); let v = spillLeft(g, n.right); const r = expr(n.right), rhs = num(n.right, r); const s = op === '**' ? `${v} ^ ${rhs}` : op === '%' ? `math.fmod(${v}, ${rhs})` : /^[|&^<>]/.test(op) ? `JS.${{ '|': 'bor', '&': 'band', '^': 'bxor', '<<': 'lshift', '>>': 'arshift', '>>>': 'rshift' }[op]}(${v}, ${rhs})` : isStr(n.right) && op === '+' ? `${v} .. ${r}` : `${v} ${op} ${rhs}`; emit(`${g} = ${s}`); return g;
  }
  /** `a += f()` w JS czyta `a` przed wywołaniem prawej strony. */
  const spillLeft = (g, r) => { const [b] = capture(() => expr(r)); if (!b.length) return g; const v = t(); emit(`local ${v} = ${g}`); return v; }, store2 = (g, s) => emit(`${g} = ${s}`);

  function unpackTo(p, v, local, decl) {
    const put = (n, s) => { if (n.type === 'AssignmentPattern') { const nm = n.left; if (nm.type !== 'Identifier') { const w = t(); emit(`local ${w} = ${s}`); emit(`if ${w} == nil then`); ind++; emit(`${w} = ${expr(n.right)}`); ind--; emit('end'); return unpackTo(nm, w, local); } emit(`${local ? 'local ' : ''}${id(nm.name)} = ${s}`); emit(`if ${id(nm.name)} == nil then`); ind++; const d = expr(n.right); emit(`${id(nm.name)} = ${d}`); ind--; emit('end'); return; } if (n.type === 'ArrayPattern' || n.type === 'ObjectPattern') { const w = t(); emit(`local ${w} = ${s}`); return unpackTo(n, w, local); } if (local) emit(`local ${id(n.name)} = ${s}`); else store(n, s); };
    if (p.type === 'ArrayPattern') { const rest_ = p.elements.at(-1)?.type === 'RestElement'; const E = rest_ ? p.elements.slice(0, -1) : p.elements; if (local && E.every((e) => e?.type === 'Identifier') && E.length) emit(`local ${E.map((e) => id(e.name)).join(', ')} = ${E.map((e, i) => `${v}[${i}]`).join(', ')}`); else E.forEach((e, i) => e && put(e, `${v}[${i}]`)); if (rest_) put(p.elements.at(-1).argument, `${v}:slice(${E.length})`); }
    else for (const q of p.properties) { if (q.type === 'RestElement') fail(q, 'reszta obiektu'); put(q.value, `${v}${q.computed ? `[${expr(q.key)}]` : key(q.key.name)}`); }
  }

  // -------------------------------------------------------------- FUNKCJE I KLASY
  let superName = null;
  function params(ps, pre = []) { const names = [...pre], late = []; for (const p of ps) { if (p.type === 'Identifier') names.push(id(p.name)); else if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') { names.push(id(p.left.name)); late.push(() => { emit(`if ${id(p.left.name)} == nil then`); ind++; const s = expr(p.right); emit(`${id(p.left.name)} = ${s}`); ind--; emit('end'); }); } else if (p.type === 'RestElement') { names.push('...'); late.push(() => emit(`local ${id(p.argument.name)} = JS.pack(...)`)); } else { const v = t(); names.push(v); if (p.type === 'AssignmentPattern') late.push(() => { emit(`if ${v} == nil then`); ind++; emit(`${v} = ${expr(p.right)}`); ind--; emit('end'); unpackTo(p.left, v, true); }); else late.push(() => unpackTo(p, v, true)); } } return [names.join(', '), late]; }
  /** `self`: funkcja jest polem obiektu, więc wywołanie przez „:” przekaże obiekt jako pierwszy argument. */
  function fn(n, self) {
    const pre = self ? [n.type === 'ArrowFunctionExpression' ? '_self' : 'self'] : [], [body, head] = capture(() => { ind++; const [h, late] = params(n.params, pre); late.forEach((f) => f()); if (n.body.type === 'BlockStatement') block(n.body.body); else if (n.body.type === 'AssignmentExpression') assign(n.body, false); else emit(`return ${expr(n.body)}`); ind--; return h; });
    return body.length === 1 && !body[0].includes('\n') ? `function(${head}) ${body[0].trim()} end` : `function(${head})\n${body.join('\n')}\n${'\t'.repeat(ind)}end`;
  }
  function method(n, name, pre = ['self']) { const [names, late] = params(n.params, pre); emit(`function ${name}(${names})`); ind++; late.forEach((f) => f()); block(n.body.body); ind--; emit('end'); }
  function klass(n, name) {
    if (drop[name]) n.body.body = n.body.body.filter((m) => !drop[name].includes(m.kind === 'constructor' ? 'constructor' : m.key.name));
    const get = n.body.body.filter((m) => m.kind === 'get'), sup = n.superClass ? expr(n.superClass) : null, was = superName; superName = sup; emit(`${name}${sup ? ` = setmetatable({}, {__index = ${sup}})` : ' = {}'}`); if (get.length) { emit(`${name}._get = {}`); emit(`${name}.__index = function(o, k) local g = ${name}._get[k] if g then return g(o) end return ${name}[k] end`); } else emit(`${name}.__index = ${name}`);
    const fields = n.body.body.filter((m) => m.type === 'PropertyDefinition' && !m.static), ctor = n.body.body.find((m) => m.kind === 'constructor'); const [names, late] = ctor ? params(ctor.value.params, ['self']) : ['self, ...', []]; emit(`function ${name}.ctor(${names})`); ind++; late.forEach((f) => f()); for (const f of fields) emit(`self${key(f.key.name)} = ${f.value ? expr(f.value) : 'nil'}`); if (ctor) block(ctor.value.body.body); else if (sup) emit(`${sup}.ctor(self, ...)`); ind--; emit('end');
    emit(`function ${name}.new(...) local o = setmetatable({}, ${name}) ${name}.ctor(o, ...) return o end`); for (const m of n.body.body) { if (m.kind === 'get') method(m.value, `${name}._get.${m.key.name}`); else if (m.kind === 'method') method(m.value, `${name}${m.static ? '.' : '.'}${id(m.key.name)}`, m.static ? ['_cls'] : ['self']); else if (m.type === 'PropertyDefinition' && m.static) emit(`${name}${key(m.key.name)} = ${expr(m.value)}`); } superName = was;
  }

  // -------------------------------------------------------------- INSTRUKCJE
  /** Instrukcja, której zmienne pomocnicze nie wyciekają na zewnątrz. */
  function scoped(f) { const [b] = capture(f); if (b.some((l) => l.startsWith('\t'.repeat(ind) + 'local _')) && b.length > 1) { emit('do'); push(b.map((l) => '\t' + l.replace(/\n/g, '\n\t'))); emit('end'); } else push(b); }
  function exprStmt(e) {
    if (e.type === 'AssignmentExpression') return assign(e, false); if (e.type === 'SequenceExpression') return e.expressions.forEach((x) => scoped(() => exprStmt(x))); if (e.type === 'UpdateExpression') { const g = target2(e.argument); return emit(`${g} ${e.operator[0]}= 1`); }
    if (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && e.callee.object.name === 'Object' && e.callee.property.name === 'assign') return objectAssign(e, false);
    if (e.type === 'LogicalExpression') { const c = cond(e.operator === '??' ? fail(e, '??') : e.left); emit(`if ${e.operator === '||' ? `not ${c}` : c} then`); ind++; exprStmt(e.right); ind--; return emit('end'); }
    if (e.type === 'ConditionalExpression') { emit(`if ${cond(e.test)} then`); ind++; exprStmt(e.consequent); ind--; emit('else'); ind++; exprStmt(e.alternate); ind--; return emit('end'); }
    if (e.type === 'ChainExpression') { const s = chainStmt(e.expression); return s; } const s = expr(e); if (/^[\w.:[\]]+\(.*\)$/s.test(s) || /\)$/.test(s) && !s.startsWith('(')) emit(s); else if (s !== 'nil' && s !== 'true' && !simple(s)) emit(`local _ = ${s}`);
  }
  function chainStmt(n) { const s = chain(n), m = /^\(if (.*?) then (.*) else nil\)$/s.exec(s); if (m && /\)$/.test(m[2])) { emit(`if ${m[1]} then`); ind++; emit(m[2]); ind--; emit('end'); } else if (!simple(s)) emit(`local _ = ${s}`); }
  function declare(d, kind) {
    if (d.id.type !== 'Identifier') { if (!d.init) fail(d, 'deklaracja'); if (d.id.type === 'ArrayPattern' && d.init.type === 'ArrayExpression' && d.id.elements.every((e) => e?.type === 'Identifier') && d.init.elements.length === d.id.elements.length) { return emit(`local ${d.id.elements.map((e) => id(e.name)).join(', ')} = ${list(d.init.elements).join(', ')}`); } const s = expr(d.init), v = atom(s) ? s : (() => { const w = t(); emit(`local ${w} = ${s}`); return w; })(); return unpackTo(d.id, v, true); }
    const nm = id(d.id.name), fw = forward.has(d.id.name) && ind === 0; if (!d.init) return fw ? 0 : emit(`local ${nm}`); if (/Function/.test(d.init.type)) { const s = fn(d.init, false); return emit(fw ? `${nm} = ${s}` : `local ${s.replace(/^function\(/, `function ${nm}(`)}`); }
    const [b, s] = capture(() => { ind++; const r = expr(d.init); ind--; return r; }); if (b.length && ind > 0 || b.length > 3) { if (!fw) emit(`local ${nm}`); emit('do'); push(b); ind++; emit(`${nm} = ${s}`); ind--; emit('end'); } else { push(b.map((l) => l.replace(/^\t/, ''))); emit(`${fw ? '' : 'local '}${nm} = ${s}`); }
  }
  const assigned = (body, name) => { let hit = false; (function w(n) { if (!n || typeof n !== 'object' || hit) return; if (Array.isArray(n)) return n.forEach(w); if ((n.type === 'AssignmentExpression' && n.left.name === name) || (n.type === 'UpdateExpression' && n.argument.name === name)) { hit = true; return; } for (const k in n) if (k !== 'loc') w(n[k]); })(body); return hit; };
  const names = (n, s = new Set()) => { (function w(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(w); if (x.type === 'Identifier') s.add(x.name); for (const k in x) if (k !== 'loc') w(x[k]); })(n); return s; };
  const body = (n) => { ind++; if (n.type === 'BlockStatement') block(n.body); else stmt(n); ind--; };
  function stmt(n) {
    switch (n.type) {
      case 'ExpressionStatement': return scoped(() => exprStmt(n.expression));
      case 'VariableDeclaration': return n.declarations.forEach((d) => declare(d, n.kind));
      case 'FunctionDeclaration': { const [nm, late] = params(n.params); emit(`${forward.has(n.id.name) && ind === 0 ? '' : 'local '}function ${id(n.id.name)}(${nm})`); ind++; late.forEach((f) => f()); block(n.body.body); ind--; return emit('end'); }
      case 'ClassDeclaration': if (!(forward.has(n.id.name) && ind === 0)) emit(`local ${id(n.id.name)}`); return klass(n, id(n.id.name));
      case 'ReturnStatement': { if (!n.argument) return emit(n.last ? 'return' : 'do return end'); const e = n.argument; if (e.type === 'AssignmentExpression' || e.type === 'UnaryExpression' && e.operator === 'void') { const s = assign(e, true); return emit(`do return ${s} end`); } const s = expr(e); return emit(`do return ${s} end`); }
      case 'IfStatement': { const multi = capture(() => cond(n.test)); if (multi[0].length && ind > 0) { emit('do'); ind++; } const c = cond(n.test); emit(`if ${c} then`); body(n.consequent); let a = n.alternate; if (a) { emit('else'); body(a); } emit('end'); if (multi[0].length && ind > 0) { ind--; emit('end'); } return; }
      case 'BlockStatement': emit('do'); ind++; block(n.body); ind--; return emit('end');
      case 'EmptyStatement': return;
      case 'BreakStatement': if (n.label) fail(n, 'etykieta'); return emit('break'); case 'ContinueStatement': if (n.label) fail(n, 'etykieta'); return emit('continue');
      case 'WhileStatement': { const [b, c] = capture(() => { ind++; const s = cond(n.test); ind--; return s; }); if (!b.length) { emit(`while ${c} do`); body(n.body); return emit('end'); } emit('while true do'); push(b); ind++; emit(`if not ${c} then break end`); ind--; body(n.body); return emit('end'); }
      case 'ForStatement': return forLoop(n);
      case 'ForOfStatement': { const L = n.left.declarations?.[0].id ?? fail(n, 'for-of'), R = n.right; if (R.type === 'ArrayExpression' && R.elements.every((e, i) => e.type === 'Literal' && e.value === R.elements[0].value + i) && typeof R.elements[0].value === 'number' && L.type === 'Identifier') { emit(`for ${id(L.name)} = ${R.elements[0].value}, ${R.elements.at(-1).value} do`); body(n.body); return emit('end'); } const s = constLit(R) ? hoist(R) : expr(R), l = t(), i = t(); emit(`local ${l} = JS.list(${s})`); emit(`for ${i} = 0, ${l}.length - 1 do`); ind++; if (L.type === 'Identifier') emit(`local ${id(L.name)} = ${l}[${i}]`); else { const w = t(); emit(`local ${w} = ${l}[${i}]`); unpackTo(L, w, true); } ind--; body(n.body); return emit('end'); }
      case 'ForInStatement': { const L = id(n.left.declarations[0].id.name), i = t(); emit(`for ${L}, ${i} in JS.pairs(${expr(n.right)}) do`); body(n.body); return emit('end'); }
      case 'ImportDeclaration': return imp(n);
      case 'ExportNamedDeclaration': if (!n.declaration) { let v = null; if (n.source) { v = `_m${++tmp}`; emit(`local ${v} = ${req(n.source.value)}`); } return n.specifiers.forEach((s) => exportsL.push([s.exported.name, v ? `${v}.${s.local.name}` : s.local.name])); } stmt(n.declaration); for (const d of n.declaration.declarations || [n.declaration]) for (const x of d.id.type === 'Identifier' ? [d.id.name] : names(d.id)) exportsL.push([x, x]); return;
    } return fail(n, 'nieobsługiwana instrukcja');
  }
  const hoist = (n) => { const was = ind; ind = 0; const s = expr(n); ind = was; let h = hoisted.find((x) => x[1] === s); if (!h) hoisted.push((h = [`_K${hoisted.length + 1}`, s])); return h[0]; };
  function forLoop(n) {
    const d = n.init?.declarations, u = n.update, c = n.test; if (d && c && u) { const v = d[0].id.name, step = u.type === 'UpdateExpression' && u.argument.name === v ? (u.operator === '++' ? 1 : -1) : u.type === 'AssignmentExpression' && u.left.name === v && u.right.type === 'Literal' && /^[+-]=$/.test(u.operator) ? (u.operator === '+=' ? 1 : -1) * u.right.value : null;
      if (step && c.type === 'BinaryExpression' && c.left.type === 'Identifier' && c.left.name === v && /^[<>]=?$/.test(c.operator) && !assigned(n.body, v) && [...names(c.right)].every((x) => !assigned(n.body, x)) && Number.isInteger(step)) { const [a, b] = list([d[0].init, c.right]); for (const e of d.slice(1)) declare(e); const lim = c.operator === '<' ? (/^-?\d+$/.test(b) ? String(+b - 1) : `${b} - 1`) : c.operator === '>' ? `${b} + 1` : b; emit(`for ${id(v)} = ${a}, ${/^\d+$/.test(lim) || !/[^\w.]/.test(b) || c.operator.length > 1 ? lim : `math.ceil(${b}) ${c.operator === '<' ? '- 1' : '+ 1'}`}${step === 1 ? '' : `, ${step}`} do`); body(n.body); return emit('end'); } }
    emit('do'); ind++; if (n.init) n.init.type === 'VariableDeclaration' ? stmt(n.init) : scoped(() => exprStmt(n.init)); const first = t(); emit(`local ${first} = true`); emit('while true do'); ind++; emit(`if ${first} then`); ind++; emit(`${first} = false`); ind--; emit('else'); ind++; if (u) scoped(() => exprStmt(u)); ind--; emit('end'); if (c) { const s = cond(c); emit(`if not ${s} then break end`); } ind--; body(n.body); emit('end'); ind--; emit('end');
  }
  function imp(n) { const m = req(n.source.value); if (!m) return; const v = `_m${++tmp}`; if (n.specifiers[0]?.type === 'ImportNamespaceSpecifier' || n.specifiers[0]?.type === 'ImportDefaultSpecifier') return emit(`local ${n.specifiers[0].local.name} = ${m}`); emit(`local ${v} = ${m}`); const S = n.specifiers.filter((s) => !skip.includes(s.local.name) && !INLINE[s.imported.name]); if (S.length) emit(`local ${S.map((s) => id(s.local.name)).join(', ')} = ${S.map((s) => v + key(s.imported.name)).join(', ')}`); }
  function block(b) { const F = b.filter((n) => n.type === 'FunctionDeclaration'), O = b.filter((n) => n.type !== 'FunctionDeclaration'); [...F, ...O].forEach(stmt); }

  // -------------------------------------------------------------- MODUŁ
  const top = ast.body.filter((n) => { const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n; const nm = d?.id?.name ?? d?.declarations?.map((x) => x.id.name); if (only) return n.type === 'ImportDeclaration' || n.type === 'BlockStatement' ? head : [nm].flat().some((x) => only.includes(x)); return ![nm].flat().some((x) => skip.includes(x)); });
  const forward = new Set(); { const pos = new Map(); for (const n of top) { const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n; if (!d) continue; if (d.id) pos.set(d.id.name, d.start); for (const x of d.declarations || []) if (x.id.type === 'Identifier') pos.set(x.id.name, x.start); } (function w(n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(w); if (n.type === 'Identifier' && pos.has(n.name) && n.start < pos.get(n.name)) forward.add(n.name); for (const k in n) if (k !== 'loc') w(n[k]); })(top); }
  const order = [...top.filter((n) => n.type === 'ImportDeclaration'), ...top.filter((n) => n.type !== 'ImportDeclaration')]; if (forward.size) emit(`local ${[...forward].map(id).join(', ')}`); order.forEach(stmt); for (const [k, v] of Object.entries(natives)) { emit(v); exportsL.push([k, k]); }
  const exp = `return {${exportsL.map(([a, b]) => `${fkey(a)} = ${b.includes('.') ? b : id(b)}`).join(', ')}}`;
  return [`--!native\n--!optimize 2\n-- Przetłumaczone automatycznie z src/${file} (roblox/tools/js2luau.mjs). Zmiany wprowadzaj w pliku źródłowym gry.`, PRELUDE, hoisted.map(([a, b]) => `local ${a} = ${b}`).join('\n'), out.join('\n'), exp].filter(Boolean).join('\n') + '\n';
}
const INLINE = { clamp: 1, sat: 1, lerp: 1, smooth: 1, wrapPi: 1 };
const PRELUDE = `local JS = require(script.Parent.JS)
local _arr = JS.arr
local function _T(x: any): boolean return x ~= nil and x ~= false and x ~= 0 and x ~= "" end
local function clamp(v: number, a: number, b: number): number return if v < a then a elseif v > b then b else v end
local function sat(v: number): number return if v < 0 then 0 elseif v > 1 then 1 else v end
local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end
local function smooth(a: number, b: number, v: number): number local t = (v - a) / (b - a) t = if t < 0 then 0 elseif t > 1 then 1 else t return t * t * (3 - 2 * t) end
local function wrapPi(a: number): number a = math.fmod(a + math.pi, math.pi * 2) return (if a < 0 then a + math.pi * 2 else a) - math.pi end
local function _hypot(a: number, b: number): number return math.sqrt(a * a + b * b) end
local function _hypot3(a: number, b: number, c: number): number return math.sqrt(a * a + b * b + c * c) end
local function _round(x: number): number return math.floor(x + 0.5) end
local function _trunc(x: number): number return if x < 0 then math.ceil(x) else math.floor(x) end`;
