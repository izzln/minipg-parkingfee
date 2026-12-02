const fs = require('fs'), path = require('path');
global.window = global; global.self = global;
const base = path.join(__dirname, 'vendor/');
const React = require(base + 'react.production.min.js');
const Babel = require(base + 'babel.min.js');
Object.assign(React, {
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useReducer: (r, init) => [init, () => {}],
  useRef: (v) => ({ current: v === undefined ? null : v }),
  useLayoutEffect: () => {}, useEffect: () => {},
  useMemo: (f) => f(), useCallback: (f) => f(),
});
let captured = null;
global.document = { getElementById: () => ({}) };
global.getComputedStyle = () => ({ backgroundColor: '' });
global.React = React;
global.ReactDOM = { createRoot: () => ({ render: (el) => { captured = el; } }) };

function walk(el, out, seen = [0]) {
  if (++seen[0] > 60000) throw new Error('节点过多，疑似死循环');
  if (el == null || typeof el === 'boolean') return out;
  if (typeof el === 'string' || typeof el === 'number') { out.texts.push(String(el)); return out; }
  if (Array.isArray(el)) { el.forEach((c) => walk(c, out, seen)); return out; }
  const t = el.type;
  if (typeof t === 'function') {
    out.types[t.name || 'anon'] = (out.types[t.name || 'anon'] || 0) + 1;
    return walk(t(el.props || {}), out, seen);
  }
  if (t === React.Fragment) return walk(el.props.children, out, seen);
  out.types[String(t)] = (out.types[String(t)] || 0) + 1;
  return walk(el.props && el.props.children, out, seen);
}

let bad = 0;
for (const f of process.argv.slice(2)) {
  try {
    captured = null;
    const srces = ['vendor/wechat_frame.jsx','vendor/showboard.jsx',f].map((x) => fs.readFileSync(path.join(__dirname, x), 'utf8'));
    const src = srces.join('\n;\n');
    const code = Babel.transform(src, { presets: ['react'] }).code;
    new Function('React', 'ReactDOM', 'document', 'getComputedStyle', code)(
      React, global.ReactDOM, document, getComputedStyle);
    if (!captured) throw new Error('没有渲染出任何东西');
    const out = { texts: [], types: {} };
    walk(captured, out);
    const undef = Object.keys(out.types).filter((k) => k === 'undefined');
    console.log('OK   ' + f + '  组件 ' + Object.keys(out.types).length + ' 种 / 文本 ' + out.texts.length + ' 段');
    console.log('     ' + out.texts.slice(0, 6).join(' · ').slice(0, 120));
    if (undef.length) { console.log('     !! undefined 组件'); bad++; }
  } catch (e) {
    bad++;
    console.log('FAIL ' + f + '  ' + String(e.message).slice(0, 300));
  }
}
process.exit(bad ? 1 : 0);
