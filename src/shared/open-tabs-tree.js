'use strict';

/**
 * 「关闭浏览器并记录」以及会话文件预览用的三级树：
 * 浏览器 → 窗口 → 每一个正在打开的页签。
 * 默认全部展开，不把同一站点合并成「域名 ×N」，也不分页隐藏叶子。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubOpenTabsTree = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function domainOf(url) {
    try {
      const u = new URL(String(url || ''));
      return u.hostname || '';
    } catch (e) {
      return '';
    }
  }

  function tabLeafLabel(tab) {
    const title = String((tab && tab.title) || '').trim();
    if (title) return title;
    const url = String((tab && tab.url) || '').trim();
    if (url) return url;
    const domain = String((tab && tab.domain) || domainOf(tab && tab.url) || '').trim();
    if (domain) return domain;
    return '(无标题)';
  }

  function asGroups(input) {
    if (!input) return [];
    if (Array.isArray(input)) return input;
    if (Array.isArray(input.groups)) return input.groups;
    if (Array.isArray(input.previews)) return input.previews;
    if (Array.isArray(input.browsers) && !input.windows) return input.browsers;
    return [input];
  }

  function browserNameOf(group) {
    if (group && group.browserName) return String(group.browserName);
    if (group && group.browser && group.browser.name) return String(group.browser.name);
    const id = (group && (group.browserId || (group.browser && group.browser.id))) || '';
    if (String(id).toLowerCase() === 'edge') return 'Edge';
    if (String(id).toLowerCase() === 'chrome') return 'Chrome';
    return id || '浏览器';
  }

  function profileOf(group) {
    if (group && group.profile) return String(group.profile);
    if (group && group.browser && group.browser.profile) return String(group.browser.profile);
    return '';
  }

  function browserNodeLabel(group, groups) {
    const name = browserNameOf(group);
    const profile = profileOf(group);
    const same = (groups || []).filter((g) => browserNameOf(g) === name);
    if (same.length > 1 && profile) return name + ' · ' + profile;
    return name;
  }

  function windowKey(groupKey, windowIndex) {
    return String(groupKey) + '::' + String(windowIndex);
  }

  function isCollapsed(collapsedWindows, key) {
    if (!collapsedWindows) return false;
    if (typeof collapsedWindows.has === 'function') return collapsedWindows.has(key);
    return !!collapsedWindows[key];
  }

  /**
   * @param {object|object[]} input 一次或多次会话/扩展预览（含 browserName、profile、windows[].tabs）
   * @param {{ collapsedWindows?: Set<string> }} [opts] 仅列出被用户手动折叠的窗口；默认全部展开
   */
  function planOpenTabsTree(input, opts) {
    const groups = asGroups(input).filter(Boolean);
    const collapsedWindows = (opts && opts.collapsedWindows) || null;
    const browsers = [];
    let tabCount = 0;
    let windowCount = 0;

    for (const group of groups) {
      if (group.ok === false && !group.windows) continue;
      const groupKey = group.key || [browserNameOf(group), profileOf(group)].filter(Boolean).join('::') || 'browser';
      const windows = [];
      const rawWindows = group.windows || [];
      for (let i = 0; i < rawWindows.length; i++) {
        const w = rawWindows[i] || {};
        const windowIndex = w.windowIndex != null ? Number(w.windowIndex) : i;
        const key = windowKey(groupKey, windowIndex);
        const tabs = (w.tabs || []).map((t) => ({
          label: tabLeafLabel(t),
          title: (t && t.title) || '',
          url: (t && t.url) || '',
          domain: (t && t.domain) || domainOf(t && t.url) || '',
          pinned: !!(t && t.pinned),
        }));
        windows.push({
          key,
          windowIndex,
          label: '窗口 ' + (windowIndex + 1),
          total: tabs.length,
          collapsed: isCollapsed(collapsedWindows, key),
          tabs,
        });
        tabCount += tabs.length;
        windowCount += 1;
      }
      browsers.push({
        key: groupKey,
        label: browserNodeLabel(group, groups),
        browserName: browserNameOf(group),
        browserId: group.browserId || (group.browser && group.browser.id) || '',
        profile: profileOf(group),
        windowCount: windows.length,
        tabCount: windows.reduce((n, w) => n + w.total, 0),
        windows,
        honesty: group.honesty || '',
        warning: String(group.warning || group.nodeWarning || '').trim(),
        stale: !!group.stale,
        locked: !!group.locked,
      });
    }

    return {
      browsers,
      browserCount: browsers.length,
      windowCount,
      tabCount,
      defaultExpanded: true,
      paged: false,
    };
  }

  return {
    tabLeafLabel,
    browserNodeLabel,
    planOpenTabsTree,
    windowKey,
  };
});
