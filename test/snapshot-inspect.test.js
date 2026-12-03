'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const inspect = require('../src/shared/snapshot-inspect');

function tab(i, extras) {
  return Object.assign({
    title: 'Tab ' + i,
    url: 'https://example.com/page/' + i,
    domain: 'example.com',
    windowIndex: 0,
    category: '未分组',
  }, extras || {});
}

describe('snapshot inspect for large sessions', () => {
  it('flattens windows, filters by query/window/group/domain, and paginates collapsed sections', () => {
    const snapshot = {
      id: 's1',
      title: '晚间会话',
      windows: [
        {
          index: 0,
          tabs: Array.from({ length: 45 }, (_, i) => tab(i, i === 3 ? { title: '发票草稿', url: 'https://finance.example.com/inv', domain: 'finance.example.com', userGroup: '财务' } : {})),
        },
        {
          index: 1,
          tabs: [tab(100, { windowIndex: 1, title: '文档', url: 'https://docs.example.org/a', domain: 'docs.example.org', category: '文档' })],
        },
      ],
    };
    const all = inspect.flattenInspectTabs(snapshot);
    assert.equal(all.length, 46);
    assert.equal(all[3].domain, 'finance.example.com');
    const facets = inspect.inspectFacets(all);
    assert.ok(facets.windows.length >= 2);
    assert.ok(facets.domains.some((d) => d.name === 'finance.example.com'));

    const hit = inspect.filterInspectTabs(all, { query: '发票' });
    assert.equal(hit.length, 1);
    assert.equal(hit[0].title, '发票草稿');

    const finance = inspect.filterInspectTabs(all, { domain: 'finance.example.com' });
    assert.equal(finance.length, 1);

    const win1 = inspect.filterInspectTabs(all, { windowIndex: 1 });
    assert.equal(win1.length, 1);
    assert.equal(win1[0].title, '文档');

    const plan = inspect.planInspectSections(all, { pageSize: inspect.PAGE_SIZE });
    assert.equal(plan.total, 46);
    assert.equal(plan.collapsedByDefault, true);
    assert.equal(plan.sections[0].collapsed, true);
    assert.equal(plan.sections[0].visible.length, 0);
    assert.equal(plan.sections[0].total, 45);

    const expanded = inspect.planInspectSections(all, {
      pageSize: 40,
      expandedWindows: new Set([0]),
      pageByWindow: new Map([[0, 0]]),
    });
    assert.equal(expanded.sections[0].collapsed, false);
    assert.equal(expanded.sections[0].visible.length, 40);
    assert.equal(expanded.sections[0].hasMore, true);
    assert.equal(expanded.sections[0].remaining, 5);

    const page2 = inspect.planInspectSections(all, {
      pageSize: 40,
      expandedWindows: new Set([0]),
      pageByWindow: new Map([[0, 1]]),
    });
    assert.equal(page2.sections[0].visible.length, 5);
    assert.equal(page2.sections[0].hasPrev, true);
    assert.equal(page2.sections[0].hasMore, false);
  });

  it('searches a snapshot library by title, url and domain', () => {
    const list = [
      { id: 'a', title: '工作窗口', tabs: [{ title: '收件箱', url: 'https://mail.example.com', domain: 'mail.example.com' }] },
      { id: 'b', title: '闲逛', tabs: [{ title: '头条', url: 'https://news.example.net', domain: 'news.example.net' }] },
    ];
    const hits = inspect.searchLibrary(list, 'mail.example');
    assert.equal(hits.tooShort, false);
    assert.equal(hits.matches.length, 1);
    assert.equal(hits.matches[0].snapshotId, 'a');
    const short = inspect.searchLibrary(list, 'x');
    assert.equal(short.tooShort, true);
    assert.equal(short.matches.length, 0);
    const miss = inspect.searchLibrary(list, 'zzzz');
    assert.equal(miss.matches.length, 0);
  });
});
