'use strict';

const { dayKeyLocal } = require('./day-tz');

const TRACKING_PARAM = /^(?:utm_[^=]+|gclid|fbclid|msclkid)$/i;
const REDIRECT_GAP_MS = 1000;

function visitKey(item, url) {
  return JSON.stringify([item.browser, item.profile, url]);
}

function pageKey(raw) {
  let url;
  try { url = new URL(raw); } catch { return raw; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return raw;
  url.search = url.search.slice(1).split('&')
    .filter((param) => !TRACKING_PARAM.test(param.split('=', 1)[0]))
    .join('&');
  // Microsoft Learn serves the same document under the old Docs host and locale-prefixed paths.
  if (url.hostname === 'docs.microsoft.com' || url.hostname === 'learn.microsoft.com') {
    url.hostname = 'learn.microsoft.com';
    url.pathname = url.pathname.replace(/^\/[a-z]{2}-[a-z]{2}(?=\/)/i, '');
    url.pathname = url.pathname.replace(/\/$/, '') || '/';
    url.hash = '';
  }
  return url.href;
}

function collapseDay(visits) {
  const aliases = new Map();
  const recent = new Map();
  const ordered = visits.sort((a, b) => a.visitTime - b.visitTime);
  const root = (key) => {
    while (aliases.has(key)) key = aliases.get(key);
    return key;
  };
  let next = 0;
  const records = ordered.map((item) => {
    // Browser timestamps can round multiple redirect hops to the same millisecond.
    while (next < ordered.length && ordered[next].visitTime === item.visitTime) {
      const visit = ordered[next++];
      recent.set(visitKey(visit, visit.url), { item: visit, key: pageKey(visit.url) });
    }
    const { key } = recent.get(visitKey(item, item.url));
    const prior = item.fromUrl && recent.get(visitKey(item, item.fromUrl));
    // Redirect hops in imported history have the same title and a recent referrer
    // in the same browser profile. Keep links between different pages on one site.
    const redirected = prior && item.url !== prior.item.url && item.title &&
      item.title === prior.item.title && item.visitTime - prior.item.visitTime <= REDIRECT_GAP_MS &&
      (key === prior.key || item.domain !== prior.item.domain);
    if (redirected) {
      const source = root(prior.key);
      const target = root(key);
      if (source !== target) aliases.set(target, source);
    }
    return { item, key, redirected };
  });

  const pages = new Map();
  for (const { item, key, redirected } of records) {
    const identity = root(key);
    const page = pages.get(identity) || { first: item, visitCount: 0, dwellSumMs: 0, engaged: false };
    if (!redirected && page.visitCount === 0 && page.first.visitTime === item.visitTime) page.first = item;
    if (!redirected) page.visitCount += 1;
    page.dwellSumMs += item.dwellMs || 0;
    page.engaged = !!(page.engaged || item.engaged);
    pages.set(identity, page);
  }
  return Array.from(pages.values()).reverse().map(({ first, visitCount, dwellSumMs, engaged }) => ({
    ...first, visitCount: Math.max(1, visitCount), dwellSumMs, engaged,
  }));
}

function collapseDailyVisits(items) {
  const days = new Map();
  for (const item of items) {
    const day = dayKeyLocal(item.visitTime);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(item);
  }
  return Array.from(days.keys()).sort().reverse().flatMap((day) => collapseDay(days.get(day)));
}

module.exports = { collapseDailyVisits };
