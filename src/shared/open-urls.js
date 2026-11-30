'use strict';

/**
 * Open a list of http(s) URLs via a provided opener (e.g. shell.openExternal).
 * This is a degraded path: system default browser, no layout/groups/pins.
 * It must never be reported as an extension restore.
 */

function planHttpUrlList(urls, { limit = 30, offset = 0, unique = true } = {}) {
  const raw = (urls || []).filter((u) => /^https?:\/\//i.test(String(u)));
  const list = unique ? [...new Set(raw)] : raw;
  const cap = Math.max(0, Number(limit) || 0) || 30;
  const safeOffset = Math.max(0, Math.min(Number(offset) || 0, list.length));
  const batch = list.slice(safeOffset, safeOffset + cap);
  const remaining = list.length - safeOffset - batch.length;
  return {
    urls: batch,
    offset: safeOffset,
    urlCount: batch.length,
    eligibleUrlCount: list.length,
    remaining,
    nextOffset: safeOffset + batch.length,
    hasMore: remaining > 0,
    via: 'system-default-browser',
    limit: cap,
  };
}

async function openHttpUrlList(urls, openFn, { limit = 30, delayMs = 0, offset = 0, unique = true } = {}) {
  const plan = planHttpUrlList(urls, { limit, offset, unique });
  const opened = [];
  const failed = [];
  for (const url of plan.urls) {
    try {
      const r = await openFn(url);
      if (r && r.ok === false) failed.push({ url, error: r.error || '打开失败' });
      else opened.push(url);
    } catch (e) {
      failed.push({ url, error: e.message || String(e) });
    }
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  const failedN = failed.length;
  const openedN = opened.length;
  let message = failedN
    ? `已请系统默认浏览器打开 ${openedN} 个网址，${failedN} 个未能打开。这不是扩展按布局恢复，也不会恢复分组或登录状态。`
    : `已请系统默认浏览器打开 ${openedN} 个网址。这不是扩展按布局恢复，也不会恢复分组或登录状态。`;
  if (plan.eligibleUrlCount > openedN + failedN || plan.remaining) {
    message += ` 全部可打开 ${plan.eligibleUrlCount} 个，本批 ${plan.urlCount} 个`;
    if (plan.offset) message += `（从第 ${plan.offset + 1} 个起）`;
    message += `，其余 ${plan.remaining} 个可继续打开。`;
  }
  return {
    ok: failedN === 0,
    opened: openedN,
    failed: failedN,
    failedUrls: failed,
    via: 'system-default-browser',
    message,
    remaining: plan.remaining,
    nextOffset: plan.nextOffset,
    hasMore: plan.hasMore,
    eligibleUrlCount: plan.eligibleUrlCount,
    offset: plan.offset,
    limit: plan.limit,
  };
}

module.exports = { openHttpUrlList, planHttpUrlList };
