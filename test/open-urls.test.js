'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { openHttpUrlList, planHttpUrlList } = require('../src/shared/open-urls');

describe('openHttpUrlList (default-browser degraded path)', () => {
  it('skips non-http URLs, caps at 30, and records opener failures', async () => {
    const seen = [];
    const r = await openHttpUrlList(
      ['https://example.com/', 'javascript:alert(1)', 'https://example.org/', 'file:///tmp/x'],
      async (url) => {
        seen.push(url);
        if (url.includes('example.org')) return { ok: false, error: 'no default browser' };
        return { ok: true };
      },
    );
    assert.deepEqual(seen, ['https://example.com/', 'https://example.org/']);
    assert.equal(r.opened, 1);
    assert.equal(r.failed, 1);
    assert.equal(r.ok, false);
    assert.equal(r.via, 'system-default-browser');
    assert.match(r.message, /不是扩展按布局恢复/);
    assert.equal(r.failedUrls[0].error, 'no default browser');
  });

  it('reports full success only when every allowed URL opens', async () => {
    const r = await openHttpUrlList(['https://example.com/'], async () => ({ ok: true }));
    assert.equal(r.ok, true);
    assert.equal(r.opened, 1);
    assert.equal(r.failed, 0);
  });
});

describe('history URL list batching', () => {
  it('dedupes, reports remaining, and continues from offset without repeating', async () => {
    const urls = [];
    for (let i = 0; i < 40; i += 1) urls.push('https://h.example/' + i);
    urls.push('https://h.example/0'); // duplicate
    const plan = planHttpUrlList(urls, { limit: 30, offset: 0 });
    assert.equal(plan.eligibleUrlCount, 40);
    assert.equal(plan.urlCount, 30);
    assert.equal(plan.remaining, 10);
    const first = await openHttpUrlList(urls, async () => ({ ok: true }), { limit: 30, offset: 0 });
    assert.equal(first.opened, 30);
    assert.equal(first.hasMore, true);
    assert.match(first.message, /其余 10/);
    const rest = await openHttpUrlList(urls, async () => ({ ok: true }), { limit: 30, offset: first.nextOffset });
    assert.equal(rest.opened, 10);
    assert.equal(rest.remaining, 0);
    assert.equal(rest.hasMore, false);
  });
});
