'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const actions = require('../src/shared/today-actions');

describe('today header information architecture', () => {
  it('keeps all five actions visible, with wording that separates save-only from close-and-record', () => {
    const plan = actions.planTodayHeaderActions({ hasAiKey: false });
    assert.deepEqual(plan.primary.map((i) => i.id), ['eod']);
    assert.equal(plan.primary[0].label, '关闭浏览器并记录');
    assert.deepEqual(plan.secondary.map((i) => i.id), ['reopen', 'save-only', 'repair', 'curate']);
    assert.deepEqual((plan.overflow && plan.overflow.items) || [], []);
    assert.equal(plan.secondary[1].label, '只保存已打开的页签，不关闭');
    assert.match(plan.secondary[3].label, /本地规则/);
    const withKey = actions.planTodayHeaderActions({ hasAiKey: true });
    assert.equal(withKey.secondary[3].label, 'AI 整理今日历史');
  });

  it('wires the renderer to the planned header and save-only flow', () => {
    const js = fs.readFileSync(path.join(__dirname, '../src/renderer/renderer.js'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
    assert.match(html, /today-actions\.js/);
    assert.match(html, /session-freshness\.js/);
    assert.match(js, /function renderTodayHeaderActions/);
    assert.match(js, /function startSaveOpenTabsOnly/);
    assert.match(js, /saveOnly/);
    assert.match(js, /assembleSessionConfirmView/);
    assert.doesNotMatch(js, /headerActions\.appendChild\(saveLive\)/);
    assert.doesNotMatch(js, /el\('details', 'header-more'\)/);
  });
});

describe('history reopen preview is deduped and honest about batches', () => {
  it('dedupes by URL, shows the full list, and does not treat 200 as the total', () => {
    const pages = [];
    for (let i = 0; i < 250; i++) pages.push({ url: `https://ex.example/p${i}`, title: 'p' + i });
    pages.push({ url: 'https://ex.example/p0', title: 'again' });
    pages.push({ url: 'https://ex.example/p1', title: 'again' });
    const plan = actions.planHistoryReopenPreview(pages, { label: '2026-12-03 全天', visitCount: 800 });
    assert.equal(plan.uniqueCount, 250);
    assert.equal(plan.pages.length, 250);
    assert.equal(plan.batch.length, 30);
    assert.equal(plan.remainingAfter, 220);
    assert.match(plan.intro, /800 次访问/);
    assert.match(plan.intro, /去重后 250/);
    assert.match(plan.intro, /不是全部数量|安全上限 200/);
    assert.doesNotMatch(plan.confirmLabel, /全部重新打开/);
    assert.equal(plan.confirmLabel, '打开本批（30 个）');
  });

  it('distinguishes opened, failed and remaining in the result text', () => {
    const text = actions.historyReopenResultText({ opened: 28, failed: 2, remaining: 20, eligibleUrlCount: 50 });
    assert.match(text, /已打开 28/);
    assert.match(text, /2 个未能打开/);
    assert.match(text, /还剩 20/);
    assert.match(text, /去重后共 50/);
    const done = actions.historyReopenResultText({ opened: 10, failed: 0, remaining: 0, eligibleUrlCount: 10 });
    assert.match(done, /没有待续开/);
  });
});

describe('repair and AI copy', () => {
  it('says when a day sync found no new visits and surfaces readable errors', () => {
    const none = actions.repairDayResultText({ inserted: 0, hubAfter: 42, errors: [] }, '2026-12-03');
    assert.match(none, /没有发现需要补入的新访问/);
    assert.match(none, /仍是 42 条/);
    const some = actions.repairDayResultText({ inserted: 7, hubAfter: 49 }, '2026-12-03');
    assert.match(some, /新补入 7 条/);
    const fail = actions.repairDayResultText({
      inserted: 1,
      errors: [{ browser: 'chrome', profile: 'Default', error: '数据库被占用' }],
    }, '2026-12-03');
    assert.match(fail, /部分浏览器读取失败/);
    assert.match(fail, /数据库被占用/);
    assert.match(actions.repairDayResultText({ skipped: 'busy' }), /正在同步中/);
  });

  it('explains outbound AI use up front and falls back honestly', () => {
    const keyed = actions.curateGateCopy(true);
    assert.match(keyed.body, /发到你在设置里配置的 AI 接口/);
    const local = actions.curateGateCopy(false);
    assert.match(local.body, /不会把浏览记录发到外部/);
    assert.match(local.confirmLabel, /本地规则/);
    assert.match(actions.curateResultBanner({ fallbackLocal: true, reason: 'ai-failed', error: '超时', items: [1] }), /已改用本地域名规则/);
    assert.match(actions.curateResultBanner({ usedAi: false, fallbackLocal: true }), /没有外发/);
  });
});
