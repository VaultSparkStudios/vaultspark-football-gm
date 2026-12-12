// Lossless JSON representation: repeated object key layouts are stored once.
// Arrays have tag0; objects have a positive one-based dictionary tag. Primitive
// values are unchanged. The outer compressed-format prefix prevents collisions
// with user fields or arrays in legacy JSON saves.
export function packJsonLayouts(value) {
  const layouts = [], ids = new Map();
  function pack(value, depth = 0) {
    if (depth > 512) throw new Error('JSON layout depth exceeds512');
    if (Array.isArray(value)) return [0, ...value.map(entry => pack(entry, depth + 1))];
    if (value === null || typeof value !== 'object') return value;
    const keys = Object.keys(value);
    const signature = JSON.stringify(keys);
    if (!ids.has(signature)) {
      ids.set(signature, layouts.length + 1);
      layouts.push(keys);
    }
    return [ids.get(signature), ...keys.map(key => pack(value[key], depth + 1))];
  }
  const data = pack(value);
  return { format: 'json-layouts-v1', layouts, data };
}

export function unpackJsonLayouts(envelope, { maxBytes = Infinity } = {}) {
  const invalid = () => { throw new Error('Invalid JSON layout save encoding.'); };
  if (!envelope || envelope.format !== 'json-layouts-v1' || !Array.isArray(envelope.layouts)
    || !Object.hasOwn(envelope, 'data') || Object.keys(envelope).some(key => !['format', 'layouts', 'data'].includes(key))) invalid();
  const layouts = envelope.layouts;
  for (const keys of layouts) {
    if (!Array.isArray(keys) || keys.some(key => typeof key !== 'string') || new Set(keys).size !== keys.length) invalid();
  }
  let expandedBytes = 0;
  const byteLength = value => new TextEncoder().encode(JSON.stringify(value)).byteLength;
  const charge = size => {
    expandedBytes += size;
    if (expandedBytes > maxBytes) throw new Error('Cloud save expands beyond the supported import limit. Your local saves are unaffected.');
  };
  const layoutBytes = Number.isFinite(maxBytes)
    ? layouts.map(keys => 2 + Math.max(0, keys.length - 1) + keys.reduce((sum, key) => sum + byteLength(key) + 1, 0))
    : null;
  function unpack(value, depth = 0) {
    if (depth > 512) invalid();
    if (!Array.isArray(value)) {
      if (value !== null && typeof value === 'object') invalid();
      if (layoutBytes) charge(byteLength(value));
      return value;
    }
    const tag = value[0];
    if (!Number.isInteger(tag) || tag < 0 || tag > layouts.length) invalid();
    if (tag === 0) {
      if (layoutBytes) charge(2 + Math.max(0, value.length - 2));
      const entries = new Array(value.length - 1);
      for (let index = 0; index < entries.length; index++) entries[index] = unpack(value[index + 1], depth + 1);
      return entries;
    }
    const keys = layouts[tag - 1];
    if (value.length !== keys.length + 1) invalid();
    if (layoutBytes) charge(layoutBytes[tag - 1]);
    const record = {};
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index];
      const entry = unpack(value[index + 1], depth + 1);
      // Treat inherited names as data fields, including the legacy prototype setter.
      if (key in Object.prototype) {
        Object.defineProperty(record, key, { value: entry, writable: true, enumerable: true, configurable: true });
      } else {
        record[key] = entry;
      }
    }
    return record;
  }
  return unpack(envelope.data);
}
