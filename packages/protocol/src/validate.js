// @ts-check
// A small JSON Schema checker (the subset the protocol schemas use), so the server and runner validate the same way
// without a second runtime dependency. Supported: type, enum, const, required, properties, additionalProperties,
// propertyNames pattern, items, minItems, maxItems, minLength, maxLength, pattern, minimum, maximum, oneOf, anyOf,
// and local $ref ("#/$defs/name"). Pure.

/** @typedef {{ path: string, message: string }} SchemaError */

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const isType = (v, t) => t === typeOf(v) || (t === 'number' && typeof v === 'number' && Number.isFinite(v));

/**
 * @param {any} schema
 * @param {any} value
 * @param {any} [root]
 * @returns {SchemaError[]}
 */
export function validate(schema, value, root = schema) {
  /** @type {SchemaError[]} */ const out = [];
  check(schema, value, '$', root, out);
  return out;
}

/** True when the value matches. */
export const valid = (schema, value) => validate(schema, value).length === 0;

function resolve(ref, root) {
  if (!ref.startsWith('#/')) throw new Error(`only local refs: ${ref}`);
  return ref.slice(2).split('/').reduce((o, k) => o?.[k], root);
}

function check(schema, v, path, root, out) {
  if (schema === true || schema == null) return;
  if (schema === false) { out.push({ path, message: 'not allowed' }); return; }
  if (schema.$ref) { check(resolve(schema.$ref, root), v, path, root, out); return; }
  const err = (message) => out.push({ path, message });
  if (schema.type) {
    const ts = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!ts.some((t) => isType(v, t))) { err(`expected ${ts.join(' or ')}, got ${typeOf(v)}`); return; }
  }
  if ('const' in schema && v !== schema.const) err(`must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(v)) err(`must be one of ${schema.enum.map((x) => JSON.stringify(x)).join(', ')}`);
  if (typeof v === 'string') {
    if (schema.minLength != null && v.length < schema.minLength) err(`shorter than ${schema.minLength}`);
    if (schema.maxLength != null && v.length > schema.maxLength) err(`longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(v)) err(`does not match ${schema.pattern}`);
  }
  if (typeof v === 'number') {
    if (schema.minimum != null && v < schema.minimum) err(`below ${schema.minimum}`);
    if (schema.maximum != null && v > schema.maximum) err(`above ${schema.maximum}`);
  }
  if (Array.isArray(v)) {
    if (schema.minItems != null && v.length < schema.minItems) err(`fewer than ${schema.minItems} items`);
    if (schema.maxItems != null && v.length > schema.maxItems) err(`more than ${schema.maxItems} items`);
    if (schema.items) v.forEach((x, i) => check(schema.items, x, `${path}[${i}]`, root, out));
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const k of schema.required ?? []) if (!(k in v)) out.push({ path: `${path}.${k}`, message: 'required' });
    const props = schema.properties ?? {};
    for (const [k, x] of Object.entries(v)) {
      if (schema.propertyNames?.pattern && !new RegExp(schema.propertyNames.pattern, 'u').test(k)) out.push({ path: `${path}.${k}`, message: 'bad key' });
      if (k in props) check(props[k], x, `${path}.${k}`, root, out);
      else if (schema.additionalProperties === false) out.push({ path: `${path}.${k}`, message: 'unknown field' });
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') check(schema.additionalProperties, x, `${path}.${k}`, root, out);
    }
  }
  if (schema.oneOf) {
    const n = schema.oneOf.filter((s) => { const e = []; check(s, v, path, root, e); return e.length === 0; }).length;
    if (n !== 1) err(n === 0 ? 'matches none of the allowed forms' : 'matches more than one form');
  }
  if (schema.anyOf && !schema.anyOf.some((s) => { const e = []; check(s, v, path, root, e); return e.length === 0; })) err('matches none of the allowed forms');
}
