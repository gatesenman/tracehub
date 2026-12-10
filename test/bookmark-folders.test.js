'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store } = require('../src/main/store');

async function newStore(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracehub-folders-'));
  const store = new Store(path.join(dir, 'hub.sqlite'));
  t.after(() => {
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await store.init();
  return store;
}

test('a growing site gets a child folder and future bookmarks follow manual filing', async (t) => {
  const store = await newStore(t);
  const urls = ['a', 'b', 'c'].map((p) => `https://work.example/${p}`);
  for (const url of urls) {
    store.addBookmark(url);
    store.autoFileBookmark(url, null, '工具');
  }
  assert.deepEqual(new Set(store.listBookmarks().map((b) => b.folder)), new Set(['工具/work.example']));
  assert.equal(store.renameBookmarkFolder('工具/work.example', '工具/项目'), true);
  const url = 'https://work.example/d';
  store.addBookmark(url);
  assert.equal(store.autoFileBookmark(url, '其他', '其他'), '工具/项目');
  store.setBookmarkFolder(url, null);
  assert.equal(store.autoFileBookmark(url, '其他', '其他'), null);
  assert.equal(store.listBookmarks().find((b) => b.url === url).folder, null);
});

test('keeps two levels after import and rejects colliding names or moves that create a third level', async (t) => {
  const store = await newStore(t);
  store.importBookmarks([{ url: 'https://example.org', folder: '资料/工具/图表' }]);
  assert.equal(store.listBookmarks()[0].folder, '资料/工具 · 图表');
  assert.equal(store.createBookmarkFolder('其他/子目录/三级'), false);
  store.createBookmarkFolder('其他');
  assert.equal(store.renameBookmarkFolder('资料', '其他/资料'), false);
  assert.equal(store.renameBookmarkFolder('资料', '其他'), false);
  assert.equal(store.renameBookmarkFolder('资料/工具 · 图表', '图表'), true);
  assert.equal(store.listBookmarks()[0].folder, '图表');
});
