'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pickChromiumSession, classifySessionPreview, partitionSessionPreviews, shortPreviewWarning, assembleSessionConfirmView, CURRENT_SESSION_MAX_IDLE_MS, SESSION_ROTATION_GRACE_MS } = require('../src/shared/session-files');
const { sampleTwoWindows, snss, tabWindow, nav, selectedNav, selectedTab } = require('./helpers/snss-build');

const NOW = Date.parse('2026-12-03T15:35:00+08:00');

function oneTab(url) {
  return snss([
    tabWindow(1, 1), nav(1, 0, url, 't'), selectedNav(1, 0), selectedTab(1, 0),
  ]);
}

describe('session file selection does not treat months-old archives as the current session', () => {
  it('still falls back within the 6-hour rotation window when the newest Session_* is locked', () => {
    const older = sampleTwoWindows();
    const files = [
      { path: '/p/Sessions/Session_3', kind: 'session', mtime: 300 },
      { path: '/p/Sessions/Session_2', kind: 'session', mtime: 200 },
    ];
    const r = pickChromiumSession(files, (f) => (f.path.endsWith('Session_3') ? null : older));
    assert.equal(r.locked, true);
    assert.equal(r.stale, true);
    assert.equal(r.sourceFile, '/p/Sessions/Session_2');
    assert.ok(r.parsed);
  });

  it('does not fall back to a February archive when the December current Session_* is locked', () => {
    const older = sampleTwoWindows();
    const files = [
      { path: '/p/Sessions/Session_1344021947232911', kind: 'session', mtime: Date.parse('2026-11-29T22:06:00+08:00') },
      { path: '/p/Sessions/Session_13414691315288366', kind: 'session', mtime: Date.parse('2026-02-05T00:33:00+08:00') },
    ];
    const r = pickChromiumSession(files, (f) => (f.path.includes('13414691315288366') ? older : null));
    assert.equal(r.parsed, false);
    assert.equal(r.locked, true);
    assert.equal(r.sourceFile, '/p/Sessions/Session_1344021947232911');
    assert.ok(!r.windows || !r.windows.length);
    assert.match(r.error, /占用|旧 Session/);
  });

  it('does not prefer a months-old complete file over a newer current file that lacks a marker', () => {
    const { cmd } = require('./helpers/snss-build');
    const complete = snss([
      cmd(255, Buffer.alloc(0)),
      tabWindow(1, 1), nav(1, 0, 'https://complete.example/', 'c'), selectedNav(1, 0), selectedTab(1, 0),
    ]);
    const incomplete = oneTab('https://incomplete.example/');
    const files = [
      { path: '/p/Sessions/Session_new', kind: 'session', mtime: Date.parse('2026-12-03T12:00:00+08:00') },
      { path: '/p/Sessions/Session_old', kind: 'session', mtime: Date.parse('2026-06-15T10:05:00+08:00') },
    ];
    const r = pickChromiumSession(files, (f) => (f.path.endsWith('Session_new') ? incomplete : complete));
    assert.equal(r.sourceFile, '/p/Sessions/Session_new');
    assert.equal(r.stale, false);
    assert.equal(r.windows[0].tabs[0].url, 'https://incomplete.example/');
  });
});

describe('freshness classification and confirm copy', () => {
  it('keeps a locked or recently flushed session in the main tree and archives Feb/June/idle profiles', () => {
    const shot = [
      { sourceFileBase: 'Session_13414691315288366', sourceMtime: Date.parse('2026-02-05T00:33:00+08:00') },
      { sourceFileBase: 'Session_13439488391031958', sourceMtime: Date.parse('2026-11-19T08:45:00+08:00') },
      { sourceFileBase: 'Session_13414691330348459', sourceMtime: Date.parse('2026-02-04T23:29:00+08:00') },
      { sourceFileBase: 'Session_13425962596601248', sourceMtime: Date.parse('2026-06-15T10:05:00+08:00') },
      { sourceFileBase: 'Session_1344021947232911', sourceMtime: Date.parse('2026-11-29T22:06:00+08:00') },
    ];
    const roles = shot.map((o) => classifySessionPreview(o, NOW).role);
    assert.deepEqual(roles, ['archive', 'archive', 'archive', 'archive', 'archive']);
    assert.ok(NOW - Date.parse('2026-11-29T22:06:00+08:00') > CURRENT_SESSION_MAX_IDLE_MS);

    const lockedRecent = classifySessionPreview({
      sourceMtime: Date.parse('2026-12-03T04:00:00+08:00'),
      locked: true,
    }, NOW);
    assert.equal(lockedRecent.role, 'current');
    assert.equal(lockedRecent.reason, 'locked');

    const freshUnlocked = classifySessionPreview({
      sourceMtime: Date.parse('2026-12-02T20:00:00+08:00'),
    }, NOW);
    assert.equal(freshUnlocked.role, 'current');
  });

  it('default confirm view has one short intro, hides Session_ ids, and keeps archives out of the main tree', () => {
    const previews = [
      {
        ok: true,
        browserName: 'Chrome',
        profile: 'Default',
        windows: [{ tabs: [{ title: 'Now', url: 'https://now.example/' }] }],
        origin: {
          sourceFileBase: 'Session_1344021947232911',
          sourceMtime: Date.parse('2026-12-03T12:00:00+08:00'),
        },
        honesty: '来源是会话文件（Session_1344021947232911，文件时间 2026-12-03 12:00）。刚打开、尚未写盘的页签可能不会出现。不能保证与此刻页签条完全一致。',
      },
      {
        ok: true,
        browserName: 'Chrome',
        profile: 'Profile 1',
        windows: [{ tabs: [{ title: 'Old', url: 'https://old.example/' }] }],
        origin: {
          sourceFileBase: 'Session_13414691315288366',
          sourceMtime: Date.parse('2026-02-05T00:33:00+08:00'),
        },
        honesty: '来源是会话文件（Session_13414691315288366，文件时间 2026-02-05 00:33）。刚打开、尚未写盘的页签可能不会出现。不能保证与此刻页签条完全一致。',
      },
    ];
    const view = assembleSessionConfirmView({ previews, now: NOW, plan: { persistVia: 'session-file' } });
    assert.match(view.intro, /当前会话文件/);
    assert.doesNotMatch(view.intro, /Session_\d/);
    assert.doesNotMatch(view.intro, /文件时间 2026/);
    assert.equal(view.current.length, 1);
    assert.equal(view.current[0].profile, 'Default');
    assert.equal(view.archives.length, 1);
    assert.equal(view.archives[0].profile, 'Profile 1');
    assert.equal(view.archiveSectionCollapsed, true);
    assert.match(view.archiveSectionLabel, /旧档/);
    assert.equal(view.confirmDanger, false);
    assert.ok(view.detailsLines.some((l) => /Session_13414691315288366/.test(l)));
    assert.equal(shortPreviewWarning(previews[0].origin), '');
    assert.ok(SESSION_ROTATION_GRACE_MS < CURRENT_SESSION_MAX_IDLE_MS);
  });

  it('partition keeps a locked current profile out of the archive list', () => {
    const { current, archives } = partitionSessionPreviews([
      { ok: true, origin: { locked: true, sourceMtime: Date.parse('2026-12-03T01:00:00+08:00') }, profile: 'Default' },
      { ok: true, origin: { lastSession: true, sourceMtime: Date.parse('2026-12-02T12:00:00+08:00') }, profile: 'Last' },
    ], NOW);
    assert.equal(current.length, 1);
    assert.equal(archives.length, 1);
    assert.equal(archives[0].profile, 'Last');
  });
});
