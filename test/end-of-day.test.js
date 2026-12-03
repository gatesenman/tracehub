'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const eod = require('../src/shared/end-of-day');

describe('end-of-day persist then organize then confirm close', () => {
  it('uses the extension only when recently seen, otherwise session-file and no precise close', () => {
    const paired = eod.planEndOfDay({ recentlySeen: true, listening: true });
    assert.equal(paired.persistVia, 'extension');
    assert.equal(paired.canPreciseClose, true);
    assert.equal(paired.closeVia, 'extension-tab-close');
    assert.match(paired.persistHonesty, /只有保存成功后才允许关闭/);
    assert.match(paired.closeHonesty, /不能保护未保存的表单/);
    assert.match(paired.closeHonesty, /不会结束整个浏览器进程/);

    const unpaired = eod.planEndOfDay({ recentlySeen: false, listening: true });
    assert.equal(unpaired.persistVia, 'session-file');
    assert.equal(unpaired.canPreciseClose, false);
    assert.equal(unpaired.closeVia, 'manual');
    assert.match(unpaired.persistHonesty, /可能不是此刻页签条/);
    assert.match(unpaired.closeHonesty, /不能精确关闭/);
    assert.match(unpaired.closeHonesty, /请自己在浏览器里关闭窗口/);
  });

  it('blocks close when persist failed or the snapshot is not from a paired extension', () => {
    const failed = eod.persistAllowsClose({ ok: false, error: '超时' });
    assert.equal(failed.allowed, false);
    assert.equal(failed.reason, 'persist-failed');
    assert.match(failed.message, /已中止关闭/);
    assert.match(failed.message, /都还开着/);

    const session = eod.persistAllowsClose({
      ok: true, persisted: true, source: 'session-file', extensionId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', tabCount: 12,
    });
    assert.equal(session.allowed, false);
    assert.equal(session.reason, 'no-precise-close');
    assert.equal(session.via, 'manual');
    assert.ok(session.alternatives.length >= 2);
    assert.ok(session.alternatives.some((s) => /请自己在 Chrome 或 Edge 里关闭窗口/.test(s)));

    const ok = eod.persistAllowsClose({
      ok: true, persisted: true, source: 'extension', extensionId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', tabCount: 12,
    });
    assert.equal(ok.allowed, true);
    assert.equal(ok.via, 'extension-tab-close');
  });

  it('close confirm copy warns about unsaved forms and never claims form protection or process kill', () => {
    const copy = eod.closeConfirmCopy({ tabCount: 8, source: 'extension' }, { ok: true, day: '2026-11-30', visits: 20, distinctUrls: 11, distinctDomains: 4 });
    assert.match(copy.body, /已成功保存 8 个页签/);
    assert.match(copy.body, /最近历史已整理到今日/);
    assert.match(copy.body, /不能保护未保存的表单/);
    assert.match(copy.body, /不会结束整个浏览器进程/);
    assert.match(copy.ackLabel, /未保存的表单或文档可能会丢失/);
    assert.doesNotMatch(copy.body, /会保护未保存|已保护表单|taskkill|结束进程/);
    const stop = eod.failedPersistStopsClose('保存失败，已中止关闭。浏览器里的页签都还开着。');
    assert.equal(stop.ok, false);
    assert.equal(stop.closed, false);
  });

  it('confirm preview copy is a single short paragraph without per-file Session_ names', () => {
    const unpaired = eod.confirmPreviewCopy(eod.planEndOfDay({ recentlySeen: false }));
    assert.match(unpaired, /当前会话文件/);
    assert.match(unpaired, /保存完成前不会关闭任何页签/);
    assert.match(unpaired, /不能保护未保存的表单/);
    assert.doesNotMatch(unpaired, /Session_/);
    const paired = eod.confirmPreviewCopy(eod.planEndOfDay({ recentlySeen: true }));
    assert.match(paired, /请扩展保存此刻打开的页签/);
  });

  it('renderer one-click flow is wired, confirms before close, and does not default to process kill', () => {
    const js = fs.readFileSync(path.join(__dirname, '../src/renderer/renderer.js'), 'utf8');
    assert.match(js, /function startEndOfDayFlow/);
    assert.equal(eod.actionButtonLabel(), '关闭浏览器并记录');
    assert.match(js, /关闭浏览器并记录/);
    assert.match(js, /persistAllowsClose/);
    assert.match(js, /hub\.eodCapture|eodCapture\(/);
    assert.match(js, /hub\.eodOrganizeHistory|eodOrganizeHistory\(/);
    assert.doesNotMatch(js, /taskkill/i);
    assert.doesNotMatch(js, /taskkill\.exe/i);
  });
});
