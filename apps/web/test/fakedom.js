// @ts-nocheck
// A tiny DOM, enough to run the Frontier Outpost page script: parse markup, query by id/class/attr, events, dialogs.
const VOID = new Set(['input', 'br', 'img', 'meta', 'link', 'use', 'path', 'circle', 'rect', 'polygon', 'line', 'hr']);
export class El {
  constructor(tag, attrs = {}, parent = null) { this.tagName = tag.toUpperCase(); this.tag = tag; this.attrs = attrs; this.children = []; this.parentNode = parent; this.listeners = {}; this.style = {}; this.text = ''; this.open = false; }
  get id() { return this.attrs.id ?? ''; }
  get dataset() { const d = {}; for (const [k, v] of Object.entries(this.attrs)) if (k.startsWith('data-')) d[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v; return d; }
  get className() { return this.attrs.class ?? ''; }
  get classList() { const el = this; return { contains: (c) => el.className.split(/\s+/).includes(c), add() {}, remove() {}, toggle() {} }; }
  get disabled() { return 'disabled' in this.attrs; } set disabled(v) { if (v) this.attrs.disabled = ''; else delete this.attrs.disabled; }
  get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get checked() { return 'checked' in this.attrs; } set checked(v) { if (v) this.attrs.checked = ''; else delete this.attrs.checked; }
  get value() { return this.attrs.value ?? ''; }
  set value(v) { this.attrs.value = String(v); }
  set innerHTML(h) { this.children = parse(String(h), this); }
  get innerHTML() { return ''; }
  set textContent(t) { this.children = []; this.text = String(t); }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(t, f) { (this.listeners[t] ??= []).push(f); }
  focus() {} scrollIntoView() {}
  showModal() { if (this.open) throw new Error(`showModal on open dialog #${this.id}`); this.open = true; this.attrs.open = ''; }
  click() { fire(this, 'click'); }
  close() { if (!this.open) return; this.open = false; delete this.attrs.open; fire(this, 'close', false); }
  matches(sel) { return sel.split(',').some((s) => matchOne(this, s.trim())); }
  closest(sel) { let e = this; while (e && e instanceof El) { if (e.matches(sel)) return e; e = e.parentNode; } return null; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  querySelectorAll(sel) { const out = []; const walk = (e) => { for (const c of e.children) { if (c.matches(sel)) out.push(c); walk(c); } }; walk(this); return out; }
}
function matchOne(e, s) {
  const parts = s.match(/^([a-z0-9]*)((?:[#.][\w-]+|\[[^\]]+\]|:checked)*)$/i);
  if (!parts) throw new Error('selector not supported: ' + s);
  if (parts[1] && e.tag !== parts[1].toLowerCase()) return false;
  for (const m of parts[2].matchAll(/#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|(:checked)/g)) {
    if (m[1] && e.id !== m[1]) return false;
    if (m[2] && !e.classList.contains(m[2])) return false;
    if (m[3] && (!(m[3] in e.attrs) || (m[4] != null && e.attrs[m[3]] !== m[4]))) return false;
    if (m[5] && !e.checked) return false;
  }
  return true;
}
function parse(h, parent) {
  const root = []; const stack = [{ children: root, el: parent }];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(h))) {
    const top = stack[stack.length - 1];
    if (m[1]) { // close
      const tag = m[1].toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].el.tag === tag) { stack.length = i; break; }
    } else if (m[2]) {
      const tag = m[2].toLowerCase(), attrs = {};
      for (const a of m[3].matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1]] = (a[2] ?? a[3] ?? a[4] ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      const el = new El(tag, attrs, top.el); top.children.push(el);
      if (!m[4] && !VOID.has(tag)) stack.push({ children: el.children, el });
    } else if (m[5]) { const t = new El('#text', {}, top.el); t.text = m[5]; t.matches = () => false; top.children.push(t); }
  }
  return root;
}
export function fire(target, type, bubbles = true, extra = {}) {
  const ev = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, key: extra.key, ...extra };
  let e = target;
  while (e) { for (const f of e.listeners?.[type] ?? []) f(ev); if (!bubbles) break; e = e.parentNode; }
  return ev;
}
export function makeDocument(html) {
  const doc = new El('#document');
  doc.innerHTML = html;
  doc.getElementById = (id) => doc.querySelector('#' + id);
  doc.body = doc.querySelector('body');
  return doc;
}
