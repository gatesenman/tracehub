'use strict';

const path = require('path');

/**
 * In-memory FS for session-file tests. Never touches a real browser profile.
 * `files` maps posix paths to Buffer or { buf, mtime, locked }.
 */
function memoryIO(files, { now = Date.now() } = {}) {
  const store = new Map();
  const written = new Map();
  const reads = [];
  const resolve = (p) => path.resolve(p);
  const directoryPrefix = (p) => {
    const dir = resolve(p);
    return dir.endsWith(path.sep) ? dir : dir + path.sep;
  };
  const put = (map, p, v, extra) => {
    const buf = Buffer.isBuffer(v) ? v : (v && v.buf) ? v.buf : Buffer.from(String(v || ''));
    const rec = {
      buf,
      mtime: (v && v.mtime != null) ? v.mtime : (extra && extra.mtime) || now,
      locked: !!(v && v.locked),
      size: buf.length,
    };
    map.set(resolve(p), rec);
  };
  for (const [p, v] of Object.entries(files || {})) put(store, p, v);

  const lookup = (p) => store.get(resolve(p)) || written.get(resolve(p));
  const hasPrefix = (p) => {
    const prefix = directoryPrefix(p);
    for (const k of [...store.keys(), ...written.keys()]) {
      if (k.startsWith(prefix)) return true;
    }
    return false;
  };

  return {
    realpath: resolve,
    lstat: (p) => ({ isSymbolicLink: () => false }),
    exists: (p) => !!lookup(p) || hasPrefix(p),
    readFile: (p) => {
      reads.push(p);
      const f = lookup(p);
      if (!f) throw Object.assign(new Error('ENOENT: ' + p), { code: 'ENOENT' });
      if (f.locked) throw Object.assign(new Error('EBUSY: ' + p), { code: 'EBUSY' });
      return Buffer.from(f.buf);
    },
    writeFile: (p, b) => put(written, p, Buffer.from(b)),
    readdir: (p) => {
      const prefix = directoryPrefix(p);
      const names = new Set();
      for (const k of store.keys()) {
        if (k.startsWith(prefix)) {
          const name = k.slice(prefix.length).split(path.sep)[0];
          if (name) names.add(name);
        }
      }
      return [...names];
    },
    stat: (p) => {
      const f = lookup(p);
      if (f) return { mtimeMs: f.mtime, mtime: new Date(f.mtime), size: f.size, isDirectory: () => hasPrefix(p) && !f };
      if (hasPrefix(p)) return { mtimeMs: now, mtime: new Date(now), size: 0, isDirectory: () => true };
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    },
    isDirectory: (p) => !lookup(p) && hasPrefix(p),
    mkdir: () => {},
    rm: (p) => { written.delete(resolve(p)); },
    tmpdir: () => '/tmp/tracehub-session-read-test',
    sleep: () => {},
    sig: (p) => {
      const f = lookup(p);
      return f ? `${f.mtime}:${f.size}` : null;
    },
    lock: (p, on) => { const f = store.get(resolve(p)); if (f) f.locked = !!on; },
    _reads: reads,
    _store: store,
  };
}

function joinProfile(base, profile, rel) {
  return path.posix.join(base, profile, rel);
}

module.exports = { memoryIO, joinProfile };
