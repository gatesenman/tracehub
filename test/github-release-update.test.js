'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { checkForUpdate } = require('../src/main/githubReleaseUpdate');
const { registerGatesenmanUpdates } = require('../src/main/gatesenmanUpdateBridge.cjs');

const setup = { name: 'TraceHub-1.2.17-setup.exe', state: 'uploaded' };
const portable = { name: 'TraceHub-1.2.17-portable.exe', state: 'uploaded' };
const extension = { name: 'TraceHub-1.2.17-extension.zip', state: 'uploaded' };
const release = (assets = [extension, portable, setup], fields = {}) => ({
  tag_name: 'v1.2.17', assets, ...fields,
});
const getUpdate = (data, opts) => checkForUpdate({
  currentVersion: '1.2.16',
  platform: 'win32',
  arch: 'x64',
  fetchImpl: async () => ({ ok: true, json: async () => data }),
  ...opts,
});

test('update selects the matching installed or portable Windows asset', async () => {
  const info = await getUpdate(release());
  assert.equal(info.assetName, setup.name);
  assert.equal(info.downloadUrl, 'https://github.com/gatesenman/TRACEHUB/releases/download/v1.2.17/TraceHub-1.2.17-setup.exe');
  assert.equal((await getUpdate(release(), { portable: true })).assetName, portable.name);
});

test('update falls back to the release page for unsupported or missing packages', async () => {
  for (const info of [
    await getUpdate(release([extension, portable, { ...setup, state: 'new' }])),
    await getUpdate(release(), { platform: 'linux' }),
    await getUpdate(release(), { arch: 'arm64' }),
    await getUpdate(release([setup]), { portable: true }),
  ]) {
    assert.equal(info.available, true);
    assert.equal(info.downloadUrl, null);
    assert.equal(info.releaseUrl, 'https://github.com/gatesenman/TRACEHUB/releases/tag/v1.2.17');
  }
});

test('update rejects malformed releases and does not offer identical or older versions', async () => {
  assert.equal((await getUpdate(release([], { tag_name: 'v1.2.17-rc.1' }))).ok, false);
  assert.equal((await getUpdate(release(), { currentVersion: '1.2.17' })).available, false);
  assert.equal((await getUpdate(release(), { currentVersion: '1.2.100' })).available, false);
});

test('the settings update action opens GitHub only after confirmation and surfaces failures', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => release([]) }));
  const handlers = new Map();
  const parent = {};
  const dialogs = [];
  const urls = [];
  let response = 1; // Cancel
  registerGatesenmanUpdates({
    app: { getVersion: () => '1.2.16' },
    dialog: { showMessageBox: async (window, opts) => {
      assert.equal(window, parent);
      dialogs.push(opts);
      return { response };
    } },
    shell: { openExternal: async (url) => urls.push(url) },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    getMainWindow: () => parent,
  });
  await handlers.get('gatesenman:check-update')();
  assert.deepEqual(dialogs[0].buttons, ['查看发布说明', '取消']);
  assert.deepEqual(urls, []);
  response = 0;
  await handlers.get('gatesenman:check-update')();
  assert.deepEqual(urls, ['https://github.com/gatesenman/TRACEHUB/releases/tag/v1.2.17']);
  globalThis.fetch.mock.mockImplementation(async () => { throw new Error('offline'); });
  await handlers.get('gatesenman:check-update')();
  assert.equal(dialogs.at(-1).type, 'warning');
});
