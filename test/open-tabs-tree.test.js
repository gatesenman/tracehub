'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tree = require('../src/shared/open-tabs-tree');

function tab(title, url, extras) {
  return Object.assign({ title, url }, extras || {});
}

describe('open tabs confirmation tree', () => {
  it('builds a fully expanded browser → window → tab tree and does not merge same-site tabs', () => {
    const preview = {
      browserName: 'Chrome',
      profile: 'Default',
      windows: [
        {
          windowIndex: 0,
          tabs: [
            tab('AI 助手', 'https://ai-bot.cn/a'),
            tab('另一个助手', 'https://ai-bot.cn/b'),
            tab('GitHub', 'https://github.com/x'),
            tab('', 'https://example.com/no-title'),
          ],
        },
        {
          windowIndex: 1,
          tabs: [tab('文档', 'https://docs.example.org/a')],
        },
      ],
    };
    const plan = tree.planOpenTabsTree(preview);
    assert.equal(plan.defaultExpanded, true);
    assert.equal(plan.paged, false);
    assert.equal(plan.browserCount, 1);
    assert.equal(plan.browsers[0].label, 'Chrome');
    assert.equal(plan.browsers[0].windows.length, 2);
    assert.equal(plan.browsers[0].windows[0].total, 4);
    assert.equal(plan.browsers[0].windows[0].collapsed, false);
    assert.equal(plan.browsers[0].windows[1].collapsed, false);
    const leaves = plan.browsers[0].windows[0].tabs.map((t) => t.label);
    assert.deepEqual(leaves, ['AI 助手', '另一个助手', 'GitHub', 'https://example.com/no-title']);
    const text = JSON.stringify(plan);
    assert.doesNotMatch(text, /×\s*\d/);
    assert.doesNotMatch(text, /ai-bot\.cn ×/);
  });

  it('keeps a browser node when only one browser is present, and groups Chrome and Edge separately', () => {
    const plan = tree.planOpenTabsTree([
      {
        browserName: 'Chrome',
        profile: 'Default',
        windows: [{ windowIndex: 0, tabs: [tab('A', 'https://a.example/')] }],
      },
      {
        browserName: 'Edge',
        profile: 'Default',
        windows: [{ windowIndex: 0, tabs: [tab('B', 'https://b.example/')] }],
      },
    ]);
    assert.equal(plan.browserCount, 2);
    assert.deepEqual(plan.browsers.map((b) => b.label), ['Chrome', 'Edge']);
    assert.equal(plan.tabCount, 2);
  });

  it('lists every leaf for 100+ tabs without paging, and only collapses windows the user folded', () => {
    const tabs = Array.from({ length: 156 }, (_, i) => tab('站点 ' + i, 'https://example.com/' + i, { domain: 'example.com' }));
    const preview = {
      browserName: 'Chrome',
      windows: [
        { windowIndex: 0, tabs: tabs.slice(0, 61) },
        { windowIndex: 1, tabs: tabs.slice(61, 109) },
        { windowIndex: 2, tabs: tabs.slice(109, 143) },
        { windowIndex: 3, tabs: tabs.slice(143) },
      ],
    };
    const plan = tree.planOpenTabsTree(preview);
    assert.equal(plan.tabCount, 156);
    assert.equal(plan.windowCount, 4);
    assert.equal(plan.paged, false);
    const allLeaves = plan.browsers[0].windows.flatMap((w) => w.tabs);
    assert.equal(allLeaves.length, 156);
    assert.ok(plan.browsers[0].windows.every((w) => w.collapsed === false));
    assert.ok(plan.browsers[0].windows.every((w) => w.tabs.length === w.total));

    const key = tree.windowKey(plan.browsers[0].key, 0);
    const folded = tree.planOpenTabsTree(preview, { collapsedWindows: new Set([key]) });
    assert.equal(folded.browsers[0].windows[0].collapsed, true);
    assert.equal(folded.browsers[0].windows[0].tabs.length, 61);
    assert.equal(folded.browsers[0].windows[1].collapsed, false);
  });

  it('disambiguates two profiles of the same browser in the top-level label', () => {
    const plan = tree.planOpenTabsTree([
      { browserName: 'Chrome', profile: 'Default', windows: [{ tabs: [tab('A', 'https://a.example/')] }] },
      { browserName: 'Chrome', profile: 'Profile 1', windows: [{ tabs: [tab('B', 'https://b.example/')] }] },
    ]);
    assert.deepEqual(plan.browsers.map((b) => b.label), ['Chrome · Default', 'Chrome · Profile 1']);
  });

  it('wires the confirmation and session-file previews to the expanded tree, not domain rollups', () => {
    const js = fs.readFileSync(path.join(__dirname, '../src/renderer/renderer.js'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '../src/renderer/styles.css'), 'utf8');
    assert.match(html, /open-tabs-tree\.js/);
    assert.match(css, /\.open-tabs-tree/);
    assert.match(js, /function renderOpenTabsTree/);
    assert.match(js, /renderOpenTabsTree\(view, currentForTree/);
    assert.match(js, /renderOpenTabsTree\(previewBox,/);
    const eodStart = js.indexOf('async function eodStartSessionFile');
    const eodEnd = js.indexOf('async function startEndOfDayFlow');
    const eod = js.slice(eodStart, eodEnd);
    assert.match(eod, /renderOpenTabsTree/);
    assert.match(eod, /assembleSessionConfirmView/);
    assert.match(eod, /此刻正在打开/);
    assert.doesNotMatch(eod, /renderPagedWindows/);
    assert.doesNotMatch(eod, /×/);
    assert.doesNotMatch(eod, /if \(r\.honesty\) view\.appendChild/);
  });
});
