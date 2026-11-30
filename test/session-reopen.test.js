'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const reopen = require('../src/shared/session-reopen');

function snap() {
  return {
    source: 'session-file',
    browserId: 'chrome',
    profile: 'Default',
    windows: [
      { windowIndex: 0, tabs: [
        { id: 't1', url: 'https://github.com/electron/electron', pinned: true },
        { id: 't2', url: 'https://example.com/new' },
      ] },
      { windowIndex: 1, tabs: [
        { id: 't3', url: 'https://www.bilibili.com/' },
        { id: 't4', url: 'chrome://settings/' },
      ] },
    ],
  };
}

describe('session-file window reopen and argument safety', () => {
  it('plans one launch group per window and skips non-http URLs', () => {
    const plan = reopen.planWindowReopen(snap());
    assert.equal(plan.via, 'session-file-window-reopen');
    assert.equal(plan.windowCount, 2);
    assert.deepEqual(plan.windows[0].urls, [
      'https://github.com/electron/electron',
      'https://example.com/new',
    ]);
    assert.deepEqual(plan.windows[1].urls, ['https://www.bilibili.com/']);
    assert.equal(plan.skippedNonHttp, 1);
    assert.equal(plan.pinnedRecorded, 1);
    assert.match(plan.limitation, /不能恢复标签分组/);
  });

  it('allow-lists profile, --new-window and http(s) URLs', () => {
    const built = reopen.buildWindowLaunch({
      browserId: 'chrome',
      exe: '/usr/bin/google-chrome',
      profile: 'Default',
      urls: ['https://example.com/a'],
    });
    assert.equal(built.ok, true);
    assert.deepEqual(built.args, ['--profile-directory=Default', '--new-window', 'https://example.com/a']);
  });

  it('rejects profile path injection and reserved names', () => {
    for (const bad of ['../Edge', 'Default/../../x', 'C:\\evil', 'Default;calc', '--user-data-dir=/tmp', 'Profile 1/foo', '']) {
      if (!bad) {
        const ok = reopen.buildWindowLaunch({
          browserId: 'chrome', exe: '/usr/bin/google-chrome', profile: '', urls: ['https://a.com/'],
        });
        assert.equal(ok.ok, true);
        assert.ok(!ok.args.some((a) => a.startsWith('--profile-directory')));
        continue;
      }
      assert.throws(
        () => reopen.buildWindowLaunch({
          browserId: 'chrome', exe: '/usr/bin/google-chrome', profile: bad, urls: ['https://a.com/'],
        }),
        /不安全|配置目录/
      );
    }
  });

  it('rejects javascript, file, data URLs and credentialed URLs', () => {
    for (const url of [
      'javascript:alert(1)',
      'file:///etc/passwd',
      'data:text/html,hi',
      'about:blank',
      'https://user:secret@example.com/',
      '--remote-debugging-port=9222',
    ]) {
      assert.throws(() => reopen.assertSafeHttpUrl(url), /拒绝|只允许/);
    }
  });

  it('rejects debug flags, user-data-dir, and unknown flags even if mixed with good URLs', () => {
    assert.throws(
      () => reopen.assertSafeLaunchArgs(['--new-window', '--remote-debugging-port=9222', 'https://a.com/']),
      /拒绝/
    );
    assert.throws(
      () => reopen.assertSafeLaunchArgs(['--user-data-dir=/tmp/evil', 'https://a.com/']),
      /拒绝/
    );
    assert.throws(
      () => reopen.assertSafeLaunchArgs(['--load-extension=/tmp/x', 'https://a.com/']),
      /拒绝/
    );
    assert.throws(
      () => reopen.assertSafeLaunchArgs(['--foo-bar', 'https://a.com/']),
      /未允许/
    );
  });

  it('runs launches through a stub and never claims via=extension', async () => {
    const plan = reopen.planWindowReopen(snap());
    const built = reopen.buildSessionReopenLaunches({
      browserId: 'chrome',
      exe: '/usr/bin/google-chrome',
      profile: 'Profile 1',
      plan,
    });
    assert.equal(built.ok, true);
    assert.equal(built.launches.length, 2);
    const calls = [];
    const result = await reopen.runSessionReopenLaunches(built, async (exe, args) => {
      calls.push({ exe, args });
      return { ok: true };
    });
    assert.equal(result.ok, true);
    assert.equal(result.via, 'session-file-window-reopen');
    assert.equal(result.pending, false);
    assert.equal(result.windows, 2);
    assert.equal(result.opened, 3);
    assert.equal(calls[0].args[0], '--profile-directory=Profile 1');
    assert.equal(calls[0].args[1], '--new-window');
    assert.ok(!JSON.stringify(result).includes('via":"extension'));
    assert.match(result.message, /不是扩展按布局恢复/);
  });
});

function bulkSnap(windowSizes, { unsafeAt } = {}) {
  let n = 0;
  const windows = windowSizes.map((size, windowIndex) => {
    const tabs = [];
    for (let i = 0; i < size; i += 1) {
      const id = 'row' + n;
      n += 1;
      tabs.push({ id, url: 'https://bulk.example/' + id });
    }
    return { windowIndex, tabs };
  });
  if (unsafeAt != null) {
    const [wi, ti] = unsafeAt;
    windows[wi].tabs.splice(ti, 0, { id: 'unsafe', url: 'https://user:pass@unsafe.example/' });
  }
  return { source: 'session-file', browserId: 'chrome', profile: 'Default', windows };
}

describe('session-file reopen plan counts and batched continue', () => {
  it('reports eligible totals honestly when a 200 cap clips a large snapshot', () => {
    // Model the documented Windows Edge Default case: many windows, more than 200 http(s) tabs.
    const sizes = Array.from({ length: 30 }, (_, i) => (i === 0 ? 35 : 20)); // 35+29*20 = 615
    const plan = reopen.planWindowReopen(bulkSnap(sizes), { maxUrls: 200 });
    assert.equal(plan.eligibleUrlCount, 615);
    assert.equal(plan.totalWindows, 30);
    assert.equal(plan.urlCount, 200);
    assert.equal(plan.offset, 0);
    assert.equal(plan.nextOffset, 200);
    assert.equal(plan.remaining, 415);
    assert.equal(plan.skippedLimit, 415);
    assert.equal(plan.hasMore, true);
    assert.ok(plan.windowCount < 30);
    assert.ok(plan.remainingWindows >= 1);
    assert.match(plan.secondConfirmText, /全部可恢复 615/);
    assert.match(plan.secondConfirmText, /还剩 415/);
    // First-batch windowCount is only the windows actually in this batch.
    const firstBatchUrls = plan.windows.reduce((n, w) => n + w.urls.length, 0);
    assert.equal(firstBatchUrls, 200);
  });

  it('continues from offset mid-window and does not reopen already taken URLs', () => {
    const snap204 = bulkSnap([80, 80, 44]);
    const first = reopen.planWindowReopen(snap204, { maxUrls: 200, offset: 0 });
    assert.equal(first.urlCount, 200);
    assert.equal(first.eligibleUrlCount, 204);
    assert.equal(first.remaining, 4);
    assert.equal(first.windows[2].clipped, true);
    assert.equal(first.windows[2].urls.length, 40);
    const rest = reopen.planWindowReopen(snap204, { maxUrls: 200, offset: first.nextOffset });
    assert.equal(rest.offset, 200);
    assert.equal(rest.urlCount, 4);
    assert.equal(rest.remaining, 0);
    assert.equal(rest.hasMore, false);
    assert.equal(rest.windows.length, 1);
    assert.equal(rest.windows[0].resumed, true);
    assert.equal(rest.windows[0].windowIndex, 2);
    assert.deepEqual(rest.windows[0].tabRowIds, ['row200', 'row201', 'row202', 'row203']);
    const firstIds = first.windows.flatMap((w) => w.tabRowIds);
    const restIds = rest.windows.flatMap((w) => w.tabRowIds);
    assert.equal(new Set([...firstIds, ...restIds]).size, 204);
    assert.ok(firstIds.every((id) => !restIds.includes(id)));
  });

  it('offset past the end yields an empty batch rather than repeating the first URLs', () => {
    const plan = reopen.planWindowReopen(bulkSnap([10, 10]), { maxUrls: 200, offset: 20 });
    assert.equal(plan.eligibleUrlCount, 20);
    assert.equal(plan.urlCount, 0);
    assert.equal(plan.remaining, 0);
    assert.equal(plan.windows.length, 0);
    assert.equal(plan.hasMore, false);
  });
});

describe('session-file reopen command-line length split', () => {
  it('splits a single window into multiple launches when the argument list would be too long', async () => {
    const long = 'https://bulk.example/' + 'a'.repeat(80);
    const tabs = Array.from({ length: 40 }, (_, i) => ({ id: 'L' + i, url: long + i }));
    const plan = reopen.planWindowReopen({ windows: [{ windowIndex: 0, tabs }] }, { maxUrls: 200 });
    const built = reopen.buildSessionReopenLaunches({
      browserId: 'chrome',
      exe: 'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
      profile: 'Default',
      plan,
      maxLaunchChars: 800,
    });
    assert.equal(built.ok, true);
    assert.ok(built.launches.length >= 2, 'expected split, got ' + built.launches.length);
    assert.equal(built.splitForArgLength, true);
    assert.match(built.limitation, /命令行长度/);
    const totalUrls = built.launches.reduce((n, l) => n + l.args.filter((a) => /^https:/.test(a)).length, 0);
    assert.equal(totalUrls, 40);
    for (const l of built.launches) {
      assert.ok(reopen.measureLaunchCommandChars(l.exe, l.args) <= 800 || l.urlCount === 1);
      assert.ok(l.args.includes('--new-window'));
    }
    const result = await reopen.runSessionReopenLaunches(built, async () => ({ ok: true }));
    assert.equal(result.ok, true);
    assert.equal(result.opened, 40);
    assert.equal(result.splitForArgLength, true);
    assert.match(result.message, /次启动/);
    assert.match(result.message, /不会回到同一个窗口/);
  });

  it('does not split small windows under the default budget', () => {
    const plan = reopen.planWindowReopen(snap());
    const built = reopen.buildSessionReopenLaunches({
      browserId: 'chrome',
      exe: '/usr/bin/google-chrome',
      profile: 'Default',
      plan,
    });
    assert.equal(built.launches.length, 2);
    assert.equal(built.splitForArgLength, false);
  });
});
