'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createWorkspace } = require('../src/main/workspace');

function fixture() {
  const now = Date.now();
  const active = ['chrome', 'edge'].map((browserId, i) => ({ id: String(i), browserId, startedAt: now - 10_000 }));
  const profiles = active.map(({ browserId }) => {
    const origin = { sourceMtime: now };
    const windows = [{ tabs: [{ url: `https://${browserId}.example/`, title: 'Page' }] }];
    return {
      ok: true, browserId, profile: 'Default', origin, windows, windowCount: 1,
      payload: { source: 'session-file', origin, capturedAt: now, browser: { id: browserId, profile: 'Default' }, windows },
    };
  });
  let stored;
  const calls = { reads: 0, close: [], reopen: [] };
  const runtime = { paused: false, active, profiles, afterClose: [], signature: 'initial' };
  runtime.service = () => createWorkspace({
    platform: 'win32',
    store: {
      getMeta: () => stored,
      setMeta: (_key, data) => { stored = data; },
      save() {},
    },
    config: { get: () => ({ workspaceEnabled: true }) },
    windows: async (ids) => {
      if (!ids) return { windows: runtime.active };
      assert.ok(JSON.parse(stored).lastClosed);
      calls.close.push(ids);
      return { windows: runtime.afterClose, changed: runtime.changed };
    },
    readProfiles: () => { calls.reads++; return runtime.profiles; },
    sessionSignature: () => runtime.signature,
    restore: async (p, opts) => {
      calls.reopen.push([p.browserId, p.profile, opts.windowIndex]);
      return { ok: true, opened: 1 };
    },
    isPaused: () => runtime.paused,
  });
  return { runtime, calls };
}

test('prepares both browsers in the background and restores the saved recovery point after restart', async () => {
  const { runtime, calls } = fixture();
  const workspace = runtime.service();
  assert.equal(workspace.state().canClose, false);
  await workspace.tick();
  const { current } = workspace.state();
  assert.equal(current.profiles.length, 2);
  assert.equal(workspace.state().canClose, true);
  assert.equal((await workspace.close(current.id)).ok, true);
  assert.equal(calls.reads, 1);
  assert.deepEqual(calls.close, [['0', '1']]);
  const restarted = runtime.service();
  assert.equal((await restarted.reopen(restarted.state().lastClosed.id)).ok, true);
  assert.deepEqual(calls.reopen, [['chrome', 'Default', 0], ['edge', 'Default', 0]]);
});

test('retains the last capture but blocks close when a browser has unrecorded windows or while paused', async () => {
  const { runtime, calls } = fixture();
  const workspace = runtime.service();
  await workspace.tick();
  const { current } = workspace.state();
  runtime.profiles[1].origin.locked = true;
  await workspace.tick();
  assert.equal(workspace.state().current.id, current.id);
  assert.match(workspace.state().status, /锁住了当前会话文件/);
  assert.equal((await workspace.close(current.id)).ok, false);
  runtime.paused = true;
  await workspace.tick();
  assert.equal(calls.reads, 2);
  assert.equal(calls.close.length, 0);
});

test('blocks close when the browser writes a newer session without changing windows', async () => {
  const { runtime, calls } = fixture();
  const workspace = runtime.service();
  await workspace.tick();
  runtime.signature = 'new';
  assert.match((await workspace.close(workspace.state().current.id)).message, /会话文件或隐私设置已变化/);
  assert.equal(calls.reads, 1);
  assert.deepEqual(calls.close, []);
});

test('rejects changes to the native window set and leaves a recovery point for partial closes', async () => {
  const { runtime } = fixture();
  const workspace = runtime.service();
  await workspace.tick();
  const { id } = workspace.state().current;
  runtime.changed = true;
  assert.equal((await workspace.close(id)).ok, false);
  assert.equal(workspace.state().lastClosed, null);
  runtime.changed = false;
  runtime.afterClose = runtime.active.slice(1);
  await workspace.tick();
  assert.match((await workspace.close(id)).message, /仍有 1 个/);
  assert.equal(workspace.state().lastClosed.id, id);
});
