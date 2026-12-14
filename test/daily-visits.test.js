'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { collapseDailyVisits } = require('../src/main/daily-visits');
const { Store } = require('../src/main/store');

const firstOpen = new Date(2026, 11, 13, 23, 40).getTime();
const nextDay = new Date(2026, 11, 14, 0, 5).getTime();

test('collapses the SmartScreen Docs-to-Learn-to-FAQ chain even when its timestamps tie', () => {
  const route = '/windows/security/threat-protection/windows-defender-smartscreen/smartscreen-faq';
  const chain = [
    'https://docs.microsoft.com' + route,
    'https://learn.microsoft.com' + route,
    'https://learn.microsoft.com/zh-cn' + route,
    'https://feedback.smartscreen.microsoft.com/smartscreenfaq.aspx',
  ];
  const open = (visitTime) => chain.map((url, i) => ({
    url,
    visitTime,
    fromUrl: chain[i - 1],
    domain: new URL(url).hostname,
    title: 'Microsoft Defender SmartScreen 常见问题解答',
    browser: 'edge',
    profile: 'Default',
  }));
  const feedbackForm = {
    ...open(firstOpen)[3],
    url: 'https://feedback.smartscreen.microsoft.com/feedback.aspx',
    title: '向 Microsoft 提供反馈',
  };
  const results = collapseDailyVisits([...open(firstOpen), feedbackForm, ...open(firstOpen + 60000)].reverse());
  assert.deepEqual(results.map(({ url, visitCount, visitTime }) => [url, visitCount, visitTime]), [
    [chain[0], 2, firstOpen],
    [feedbackForm.url, 1, firstOpen],
  ]);
});

test('keeps meaningful query parameters and unrelated pages with identical titles', () => {
  const url = 'https://example.com/results?q=one';
  const visit = { title: 'Search', visitTime: firstOpen, domain: 'example.com', browser: 'edge', profile: 'Default' };
  const results = collapseDailyVisits([
    { ...visit, url },
    { ...visit, url: url + '&utm_source=mail', visitTime: firstOpen + 5000, dwellMs: 50000, engaged: true },
    { ...visit, url: 'https://example.com/results?q=two', fromUrl: url, visitTime: firstOpen + 500 },
    { ...visit, url: 'https://other.example/results?q=one', fromUrl: url, domain: 'other.example', profile: 'Work' },
  ]);
  assert.equal(results.length, 3);
  const page = results.find((item) => item.url === url);
  assert.equal(page.visitCount, 2);
  assert.equal(page.visitTime, firstOpen);
  assert.equal(page.dwellSumMs, 50000);
  assert.equal(page.engaged, true);
});

test('category visits use complete matching history, local days, and the browser filter', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracehub-daily-visits-'));
  const store = new Store(path.join(dir, 'hub.sqlite'));
  t.after(() => {
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await store.init();

  const url = 'https://example.com/document';
  const trackedUrl = url + '?utm_medium=email';
  const hiddenUrl = 'https://example.com/hidden';
  const visit = (url, visitTime, browser = 'edge', title = url) => ({ url, visitTime, browser, title });
  store.upsertVisits([
    visit(trackedUrl, firstOpen + 60000, 'edge', 'Edge visit'),
    visit(url, firstOpen, 'chrome', 'First title'),
    visit(url, nextDay, 'edge', 'Next day'),
    visit(hiddenUrl, firstOpen - 60000),
    ...Array.from({ length: 501 }, (_, i) => visit('https://unclassified.example/' + i, nextDay + i + 1)),
  ]);
  for (const page of [url, trackedUrl, hiddenUrl]) store.setCategory(page, '开发/文档');
  store.db.run('UPDATE visits SET hidden = 1 WHERE url = ?', [hiddenUrl]);

  const display = (rows) => rows.map(({ title, visitTime, visitCount }) => [title, visitTime, visitCount]);
  assert.deepEqual(display(store.categoryVisits('开发/文档')), [
    ['Next day', nextDay, 1],
    ['First title', firstOpen, 2],
  ]);
  assert.deepEqual(display(store.categoryVisits('开发/文档', 'edge')), [
    ['Next day', nextDay, 1],
    ['Edge visit', firstOpen + 60000, 1],
  ]);
  assert.deepEqual(display(collapseDailyVisits(store.timelineForDay('2026-12-13'))), [
    ['First title', firstOpen, 2],
  ]);
  assert.equal(store.statsForDay('2026-12-13').distinctUrls, 1);
  assert.equal(store.statsForDay('2026-12-13').visits, 2);
});
