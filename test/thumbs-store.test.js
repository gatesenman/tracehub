'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/main/store');
const { ThumbWorker } = require('../src/main/thumbs');

it('serializes capture requests and skips queued work during a privacy pause', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracehub-thumb-serial-'));
  try {
    let paused = false;
    let finish;
    const firstCapture = new Promise((resolve) => { finish = resolve; });
    const worker = new ThumbWorker({}, dir, { isPaused: () => paused });
    const started = [];
    worker._capture = async (url) => {
      started.push(url);
      return firstCapture;
    };
    const first = worker.capture('https://one.example/');
    const second = worker.capture('https://two.example/');
    const third = worker.capture('https://three.example/');
    await Promise.resolve();
    assert.deepEqual(started, ['https://one.example/']);
    paused = true;
    finish(true);
    assert.deepEqual(await Promise.all([first, second, third]), [true, false, false]);
    assert.deepEqual(started, ['https://one.example/']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('thumb store queue and blank-file invalidation', () => {
  let dir;
  let store;

  before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracehub-thumbs-'));
    store = new Store(path.join(dir, 'hub.sqlite'));
    await store.init();
  });

  after(() => {
    try { store.close(); } catch (e) { /* ignore */ }
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('prefers uncapped URLs and only retries failed thumbs after the cooldown', () => {
    const now = 1_000_000_000;
    store.upsertVisits([
      { url: 'https://fresh.example/a', title: 'fresh', visitTime: now, browser: 'edge', browserName: 'Microsoft Edge', profile: 'Default' },
      { url: 'https://recent-fail.example/b', title: 'recent', visitTime: now - 1000, browser: 'edge', browserName: 'Microsoft Edge', profile: 'Default' },
      { url: 'https://old-fail.example/c', title: 'old', visitTime: now - 2000, browser: 'edge', browserName: 'Microsoft Edge', profile: 'Default' },
      { url: 'https://ok.example/d', title: 'ok', visitTime: now + 5000, browser: 'edge', browserName: 'Microsoft Edge', profile: 'Default' },
    ]);
    store.setThumb('https://recent-fail.example/b', null, true, now - 1000);
    store.setThumb('https://old-fail.example/c', null, true, now - (7 * 60 * 60 * 1000));
    store.setThumb('https://ok.example/d', path.join(dir, 'ok.jpg'), false, now);

    const first = store.urlsNeedingThumb(10, now, 6 * 60 * 60 * 1000);
    assert.deepEqual(first, ['https://fresh.example/a', 'https://old-fail.example/c']);
    const onlyNew = store.urlsNeedingThumb(1, now, 6 * 60 * 60 * 1000);
    assert.deepEqual(onlyNew, ['https://fresh.example/a']);
  });

  it('lists successful thumbs and can mark uninformative files as failed for immediate retry', async () => {
    const blank = path.join(dir, 'blank.jpg');
    const good = path.join(dir, 'good.jpg');
    fs.writeFileSync(blank, 'blank');
    fs.writeFileSync(good, 'good');
    store.upsertVisits([
      { url: 'https://blank.example/x', title: 'blank', visitTime: 50, browser: 'edge', browserName: 'Microsoft Edge', profile: 'Default' },
    ]);
    store.setThumb('https://blank.example/x', blank, false, 50);
    store.setThumb('https://ok.example/d', good, false, 60);
    const listed = store.listCapturedThumbs().map((r) => r.url).sort();
    assert.ok(listed.includes('https://blank.example/x'));
    assert.ok(listed.includes('https://ok.example/d'));

    const worker = new ThumbWorker(store, dir, { isEnabled: () => false });
    const n = await worker.invalidateUninformativeThumbs({
      assessFile: (file) => ({ ok: !String(file).endsWith('blank.jpg') }),
      deleteFiles: true,
    });
    assert.equal(n, 1);
    assert.equal(fs.existsSync(blank), false);
    assert.equal(fs.existsSync(good), true);
    const left = store.listCapturedThumbs().map((r) => r.url);
    assert.ok(!left.includes('https://blank.example/x'));
    assert.ok(left.includes('https://ok.example/d'));
    // captured_at=0 so it is immediately retryable
    const retry = store.urlsNeedingThumb(10, Date.now(), 6 * 60 * 60 * 1000);
    assert.ok(retry.includes('https://blank.example/x'));
  });
});
