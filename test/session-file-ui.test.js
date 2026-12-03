'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const ui = require('../src/renderer/session-file-ui');
const cap = require('../src/renderer/capabilities');

describe('session-file UI entry and honest capability copy', () => {
  it('exposes a prominent no-extension entry and preview-then-save wording', () => {
    assert.equal(ui.entryTitle(), '从会话文件读取页签（无需扩展）');
    assert.match(ui.entryIntro(), /无需扩展/);
    assert.match(ui.entryIntro(), /预览再保存/);
    assert.match(ui.entryIntro(), /不会结束浏览器进程/);
    assert.match(ui.entryIntro(), /Firefox 本轮不在范围内/);
    assert.match(ui.entryIntro(), /扩展仍是可选增强/);
    assert.match(ui.previewFirstHint(), /预览/);
    assert.match(ui.emptyWorkspaceHint(), /还没有保存过页签/);
    assert.doesNotMatch(ui.emptyWorkspaceHint(), /无需扩展|加载已解压|配对令牌|127\.0\.0\.1/);
    assert.equal(ui.emptyWorkspaceButton(), '保存当前打开的页签');

  });

  it('labels restore and close honestly for session-file snapshots', () => {
    const s = { source: 'session-file', persisted: true, origin: { stale: true, locked: true, sourceMtime: Date.now() }, extensionId: '', tabCount: 3 };
    assert.equal(ui.restoreButtonLabel(s), '按窗口重新打开网址…');
    assert.match(ui.sourceBadgeText(s), /会话文件/);
    assert.match(ui.sourceBadgeText(s), /不是此刻页签条/);
    assert.match(ui.closeDisabledReason(s), /不能按 tabId 关闭/);
    assert.equal(ui.canOfferPreciseClose(s), false);
    assert.match(ui.restoreHonesty(s), /不能恢复标签分组/);
    // Forged extension id must not enable close on a session-file snapshot
    assert.equal(ui.canOfferPreciseClose({ ...s, extensionId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }), false);
  });

  it('keeps precise close only for real extension snapshots', () => {
    const ext = { source: 'extension', extensionId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', persisted: true, closeStatus: 'none' };
    assert.equal(ui.canOfferPreciseClose(ext), true);
    assert.equal(ui.restoreButtonLabel(ext), '按组恢复…');
  });

  it('updates capability lists so session-file read is available without the extension', () => {
    const lists = cap.withoutExtensionCapabilities();
    assert.ok(lists.available.some((s) => /会话文件/.test(s)));
    assert.ok(lists.unavailable.some((s) => /tabId|分组|实时/.test(s)));
    assert.ok(!lists.unavailable.some((s) => s === '读取当前真实已打开的页签（不会从历史猜测）'));
  });

  it('gives the Today save-open-tabs button an unpaired path into preview-then-save, not a dead end', () => {
    assert.match(ui.todaySaveOpenTabsTitle(), /会话文件/);
    assert.match(ui.todaySaveOpenTabsTitle(), /预览再确认保存/);
    assert.match(ui.todaySaveOpenTabsTitle(), /已配对扩展/);
    assert.doesNotMatch(ui.todaySaveOpenTabsTitle(), /不能读取当前页签/);
    assert.match(ui.todaySaveOpenTabsUnpairedHint(), /未配对扩展/);
    assert.match(ui.todaySaveOpenTabsUnpairedHint(), /会话文件/);
    assert.match(ui.todaySaveOpenTabsUnpairedHint(), /预览再确认保存/);
    assert.doesNotMatch(ui.todaySaveOpenTabsUnpairedHint(), /不能读取当前页签/);
    assert.doesNotMatch(ui.todaySaveOpenTabsUnpairedHint(), /需要已配对的 Chrome \/ Edge 扩展/);
  });
});

describe('renderer wires the session-file entry', () => {
  it('mounts the session-file UI module and calls the capture flow from the snapshot workspace', () => {
    const fs = require('fs');
    const path = require('path');
    const html = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
    const js = fs.readFileSync(path.join(__dirname, '../src/renderer/renderer.js'), 'utf8');
    assert.match(html, /session-file-ui\.js/);
    assert.match(js, /startSessionFileCapture/);
    assert.match(js, /startSessionFileAfterSnapshots/);
    assert.match(js, /maybeStartPendingSessionFileCapture/);
    assert.match(js, /sessionFileListProfiles/);
    assert.match(js, /sessionFileSave/);
    assert.match(js, /session-file-window-reopen/);
    assert.match(js, /maybeContinueSessionReopen/);
    assert.match(js, /restorePlanSummary/);
    assert.match(js, /continueButtonLabel/);
  });
});

  it('uses a warning tone for stale, last-session, racy or truncated previews and honest empty-profile copy', () => {
    assert.equal(ui.previewHonestyTone({ lastSession: true }), 'warn');
    assert.equal(ui.previewHonestyTone({ racy: true }), 'warn');
    assert.equal(ui.previewHonestyTone({ truncated: true }), 'warn');
    assert.equal(ui.previewHonestyTone({ stale: true }), 'warn');
    assert.equal(ui.previewHonestyTone({}), 'muted');
    const none = ui.profileListStatus([], 'scope');
    assert.equal(none.canPreview, false);
    assert.match(none.text, /没有发现 Chrome \/ Edge 配置目录/);
    const empty = ui.profileListStatus([{ key: 'chrome::Default', hasSessionFiles: false }]);
    assert.equal(empty.canPreview, false);
    assert.match(empty.text, /没有可读取的会话文件/);
    assert.equal(empty.tone, 'warn');
    const ok = ui.profileListStatus([{ key: 'chrome::Default', hasSessionFiles: true }], '请选择配置');
    assert.equal(ok.canPreview, true);
    assert.equal(ok.text, '请选择配置');
  });

describe('session-file reopen plan copy and continue offer', () => {
  it('summarizes eligible totals, this batch and remaining instead of calling a clipped batch the full set', () => {
    const plan = {
      via: 'session-file-window-reopen',
      eligibleUrlCount: 614,
      totalWindows: 30,
      urlCount: 200,
      windowCount: 9,
      remaining: 414,
      offset: 0,
      skippedNonHttp: 2,
      needsSecondConfirm: true,
      maxUrls: 200,
    };
    const text = ui.restorePlanSummary(plan);
    assert.match(text, /全部可恢复 614/);
    assert.match(text, /30 个窗口/);
    assert.match(text, /本批将打开 200/);
    assert.match(text, /其余 414/);
    assert.doesNotMatch(text, /^共 200 个可恢复网址/);
    assert.equal(ui.shouldOfferNextSessionReopen(plan, { ok: true, plan }), true);
    assert.match(ui.continueSessionReopenText(plan), /还剩 414/);
    assert.match(ui.continueSessionReopenText(plan), /本批最多 200/);
  });

  it('computes a resume offset from already attempted tabs and stops at the first unopened one', () => {
    const s = {
      source: 'session-file',
      windows: [
        { tabs: [
          { url: 'https://a.example/', restoreStatus: 'opened' },
          { url: 'https://b.example/', restoreStatus: 'failed' },
          { url: 'chrome://settings/' },
          { url: 'https://c.example/' },
          { url: 'https://d.example/', restoreStatus: 'opened' },
        ] },
      ],
    };
    const r = ui.resumeOffsetFromSnapshot(s);
    assert.equal(r.eligibleUrlCount, 4);
    assert.equal(r.offset, 2);
    assert.equal(r.remaining, 2);
    assert.equal(ui.continueButtonLabel(r), '继续打开剩余 2 个网址…');
    assert.equal(ui.shouldOfferNextSessionReopen({ remaining: 0, via: 'session-file-window-reopen' }, { ok: true }), false);
  });
});

describe('session-file restore origin and pin honesty', () => {
  it('warns when reopening a locked or last-session snapshot and notes pins that will not stay pinned', () => {
    const locked = { source: 'session-file', origin: { locked: true, stale: true } };
    assert.match(ui.restoreOriginWarning(locked), /不是此刻页签条/);
    assert.match(ui.restoreOriginWarning({ source: 'session-file', origin: { lastSession: true } }), /上次会话/);
    assert.match(ui.restoreOriginWarning({ source: 'session-file', origin: { racy: true } }), /仍在变化/);
    assert.equal(ui.restoreOriginWarning({ source: 'extension', origin: { stale: true } }), '');
    const note = ui.restoreLimitsNote({ pinnedRecorded: 3, groupRecorded: 2 });
    assert.match(note, /3 个固定页签/);
    assert.match(note, /不会保持固定/);
    assert.match(note, /2 个带分组/);
    const plan = {
      via: 'session-file-window-reopen',
      eligibleUrlCount: 40,
      totalWindows: 2,
      urlCount: 40,
      windowCount: 2,
      remaining: 0,
      pinnedRecorded: 3,
      needsSecondConfirm: true,
      secondConfirmText: '即将按窗口打开 40 个网址。',
    };
    const text = ui.largeReopenConfirmText(plan, locked);
    assert.match(text, /不是此刻页签条/);
    assert.match(text, /3 个固定页签/);
  });
});

describe('session-file tab restore status labels', () => {
  it('labels already opened, failed, and remaining session-file tabs honestly', () => {
    const s = {
      source: 'session-file',
      windows: [{ tabs: [
        { url: 'https://a.example/', restoreStatus: 'opened' },
        { url: 'https://b.example/', restoreStatus: 'failed' },
        { url: 'https://c.example/' },
      ] }],
    };
    assert.deepEqual(ui.tabRestoreStatusLabel(s.windows[0].tabs[0], s), { text: '已打开', tone: 'ok' });
    assert.deepEqual(ui.tabRestoreStatusLabel(s.windows[0].tabs[1], s), { text: '打开失败', tone: 'fail' });
    assert.deepEqual(ui.tabRestoreStatusLabel(s.windows[0].tabs[2], s), { text: '未打开（可继续）', tone: 'muted' });
    const fresh = { source: 'session-file', windows: [{ tabs: [{ url: 'https://a.example/' }] }] };
    assert.equal(ui.tabRestoreStatusLabel(fresh.windows[0].tabs[0], fresh), null);
    const ext = { source: 'extension', windows: [{ tabs: [{ url: 'https://a.example/', restoreStatus: 'failed' }] }] };
    assert.deepEqual(ui.tabRestoreStatusLabel(ext.windows[0].tabs[0], ext), { text: '恢复失败', tone: 'fail' });
  });
});

describe('simplified shutdown workspace copy', () => {
  it('keeps the first-screen hero short, honest, and free of setup jargon', () => {
    const unpaired = ui.workspaceHeroCopy(false);
    const paired = ui.workspaceHeroCopy(true);
    assert.equal(unpaired.title, '关机前整理');
    assert.equal(unpaired.primary, '关闭浏览器并记录');
    assert.equal(paired.primary, '关闭浏览器并记录');
    assert.equal(unpaired.moreLabel, '更多选项 / 装扩展');
    assert.match(unpaired.lead, /保存打开的页签/);
    assert.match(unpaired.lead, /整理最近的浏览记录/);
    assert.match(unpaired.lead, /确认才考虑关闭/);
    assert.match(unpaired.honesty, /不能保护未保存的表单/);
    assert.match(unpaired.honesty, /不能替你精确关闭/);
    assert.match(paired.honesty, /不能保护未保存的表单/);
    assert.match(paired.honesty, /不会结束整个浏览器进程/);
    for (const copy of [unpaired, paired, { text: ui.emptyWorkspaceHint() }]) {
      const text = copy.lead ? [copy.title, copy.lead, copy.honesty, copy.primary].join('\n') : copy.text;
      assert.doesNotMatch(text, /127\.0\.0\.1/);
      assert.doesNotMatch(text, /配对令牌/);
      assert.doesNotMatch(text, /加载已解压/);
      assert.doesNotMatch(text, /17864/);
      assert.doesNotMatch(text, /不装扩展时可以使用/);
    }
  });
});

