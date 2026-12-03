'use strict';

/**
 * 大会话（几十到上百个页签）的扫描、搜索、按窗口/分组/域名整理，以及渲染分页。
 * 不一次把全部行铺进 DOM：窗口默认折叠，展开后按页显示。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubSnapshotInspect = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PAGE_SIZE = 40;
  const COLLAPSE_TAB_THRESHOLD = 40;
  const LIBRARY_QUERY_MIN = 2;
  const LIBRARY_LIMIT = 50;

  function domainOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch (e) {
      return '';
    }
  }

  function groupNameOf(tab) {
    return (tab && (tab.groupName || tab.groupTitle || tab.userGroup || tab.category)) || '未分组';
  }

  function flattenInspectTabs(snapshot) {
    const rows = [];
    const windows = (snapshot && snapshot.windows) || [];
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i] || {};
      const wi = w.windowIndex != null ? Number(w.windowIndex) : i;
      for (const t of w.tabs || []) {
        rows.push(Object.assign({}, t, {
          windowIndex: t.windowIndex != null ? Number(t.windowIndex) : wi,
          windowId: t.windowId != null ? t.windowId : w.windowId,
          groupName: groupNameOf(t),
          domain: t.domain || domainOf(t.url) || '(无域名)',
        }));
      }
    }
    return rows;
  }

  function countMap(tabs, keyFn) {
    const m = new Map();
    for (const t of tabs || []) {
      const k = keyFn(t);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  }

  function inspectFacets(tabs) {
    const list = tabs || [];
    const windows = [...countMap(list, (t) => Number(t.windowIndex) || 0).entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([index, count]) => ({ index, count, label: '窗口 ' + (index + 1) }));
    const groups = [...countMap(list, groupNameOf).entries()]
      .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'zh-CN'))
      .map(([name, count]) => ({ name, count }));
    const domains = [...countMap(list, (t) => t.domain || domainOf(t.url) || '(无域名)').entries()]
      .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'zh-CN'))
      .map(([name, count]) => ({ name, count }));
    return { tabCount: list.length, windowCount: windows.length, windows, groups, domains };
  }

  function tabMatchesQuery(tab, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    const hay = [
      tab && tab.title,
      tab && tab.url,
      tab && tab.domain,
      tab && tab.groupName,
      tab && tab.groupTitle,
      tab && tab.userGroup,
      tab && tab.category,
    ].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  }

  function filterInspectTabs(tabs, opts) {
    const o = opts || {};
    const q = String(o.query || '').trim();
    const hasWindow = o.windowIndex != null && o.windowIndex !== '';
    const wantWindow = hasWindow ? Number(o.windowIndex) : null;
    const group = o.group ? String(o.group) : '';
    const domain = o.domain ? String(o.domain) : '';
    return (tabs || []).filter((t) => {
      if (hasWindow && Number(t.windowIndex) !== wantWindow) return false;
      if (group && groupNameOf(t) !== group) return false;
      if (domain && (t.domain || domainOf(t.url) || '(无域名)') !== domain) return false;
      if (q && !tabMatchesQuery(t, q)) return false;
      return true;
    });
  }

  function topNames(tabs, keyFn, limit) {
    return [...countMap(tabs, keyFn).entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit || 5)
      .map(([name, count]) => ({ name, count }));
  }

  function isExpanded(expandedWindows, index, defaultExpanded) {
    if (!expandedWindows) return defaultExpanded;
    if (typeof expandedWindows.has === 'function') {
      if (expandedWindows.has(index)) return true;
      if (expandedWindows.has(String(index))) return true;
      return defaultExpanded;
    }
    if (Object.prototype.hasOwnProperty.call(expandedWindows, index)) return !!expandedWindows[index];
    if (Object.prototype.hasOwnProperty.call(expandedWindows, String(index))) return !!expandedWindows[String(index)];
    return defaultExpanded;
  }

  function pageOf(pageByWindow, index) {
    if (!pageByWindow) return 0;
    if (typeof pageByWindow.get === 'function') {
      const n = pageByWindow.get(index);
      if (n == null) return Number(pageByWindow.get(String(index))) || 0;
      return Number(n) || 0;
    }
    return Number(pageByWindow[index] != null ? pageByWindow[index] : pageByWindow[String(index)]) || 0;
  }

  /**
   * 把过滤后的页签编成按窗口分区的渲染计划：总页签较多时默认折叠窗口，展开后分页，避免一次插入几百个 DOM 节点。
   */
  function planInspectSections(tabs, opts) {
    const o = opts || {};
    const pageSize = Math.max(1, Number(o.pageSize) || PAGE_SIZE);
    const threshold = o.collapseTabThreshold != null ? Number(o.collapseTabThreshold) : COLLAPSE_TAB_THRESHOLD;
    const byWin = new Map();
    for (const t of tabs || []) {
      const wi = t.windowIndex != null ? Number(t.windowIndex) : 0;
      if (!byWin.has(wi)) byWin.set(wi, []);
      byWin.get(wi).push(t);
    }
    const total = (tabs || []).length;
    const collapsedByDefault = total >= threshold;
    const sections = [];
    const indexes = [...byWin.keys()].sort((a, b) => a - b);
    for (const index of indexes) {
      const list = byWin.get(index);
      const expanded = isExpanded(o.expandedWindows, index, !collapsedByDefault);
      const page = Math.max(0, pageOf(o.pageByWindow, index));
      const start = expanded ? page * pageSize : 0;
      const visible = expanded ? list.slice(start, start + pageSize) : [];
      sections.push({
        windowIndex: index,
        label: '窗口 ' + (index + 1),
        total: list.length,
        collapsed: !expanded,
        offset: start,
        page,
        pageSize,
        visible,
        remaining: expanded ? Math.max(0, list.length - start - visible.length) : list.length,
        hasPrev: expanded && start > 0,
        hasMore: expanded && (start + visible.length) < list.length,
        domains: topNames(list, (t) => t.domain || domainOf(t.url) || '(无域名)', 4),
        groups: topNames(list, groupNameOf, 4),
      });
    }
    return {
      total,
      sectionCount: sections.length,
      collapsedByDefault,
      pageSize,
      sections,
    };
  }

  function searchLibrary(entries, query, limit) {
    const q = String(query || '').trim();
    const cap = Math.max(1, Number(limit) || LIBRARY_LIMIT);
    if (q.length < LIBRARY_QUERY_MIN) return { query: q, matches: [], tooShort: q.length > 0 };
    const qLower = q.toLowerCase();
    const matches = [];
    for (const entry of entries || []) {
      const snapTitle = (entry && entry.title) || '';
      const snapshotId = entry && entry.id;
      const titleHit = String(snapTitle).toLowerCase().includes(qLower);
      for (const t of (entry && entry.tabs) || []) {
        const row = Object.assign({ domain: (t && t.domain) || domainOf(t && t.url) }, t || {});
        if (!titleHit && !tabMatchesQuery(row, q)) continue;
        matches.push({
          snapshotId,
          snapshotTitle: snapTitle,
          createdAt: (entry && entry.createdAt) || 0,
          source: (entry && entry.source) || '',
          title: row.title || row.url,
          url: row.url,
          domain: row.domain || '',
          windowIndex: row.windowIndex != null ? Number(row.windowIndex) : 0,
        });
        if (matches.length >= cap) {
          return { query: q, matches, tooShort: false, hitLimit: true };
        }
      }
    }
    return { query: q, matches, tooShort: false, hitLimit: false };
  }

  function shutdownOrganizeStatus(snapshot) {
    const persisted = !!(snapshot && snapshot.persisted);
    const sessionFile = !!(snapshot && snapshot.source === 'session-file');
    const canClose = !!(
      snapshot
      && persisted
      && snapshot.source === 'extension'
      && snapshot.extensionId
      && snapshot.closeStatus !== 'done'
    );
    return {
      persisted,
      canClose,
      sessionFile,
      items: [
        {
          ok: persisted,
          text: persisted
            ? '这份快照已保存在本机，关闭应用后再打开还能找到。'
            : '尚未确认保存到本机，先不要关闭浏览器里的页签。',
        },
        {
          ok: true,
          text: '浏览器里的页签默认都还开着。整理过程不会结束整个浏览器进程。',
        },
        {
          ok: true,
          text: '不能保护未保存的表单、文档或滚动位置。若页面上有未提交内容，请自己先处理。',
        },
        {
          ok: canClose,
          text: canClose
            ? '这是已配对扩展保存的快照，确认后可按页签逐个关闭。关闭时可能不会弹出网页自己的“离开此页”提示。'
            : (sessionFile
              ? '会话文件快照不能按 tabId 关闭页签。若要在核对后关闭，请用已配对扩展再保存一份更接近实时的快照。'
              : '当前不能按页签关闭。未持久化、不是扩展快照，或已经关闭过。'),
        },
      ],
    };
  }

  return {
    PAGE_SIZE,
    COLLAPSE_TAB_THRESHOLD,
    LIBRARY_QUERY_MIN,
    domainOf,
    groupNameOf,
    flattenInspectTabs,
    inspectFacets,
    tabMatchesQuery,
    filterInspectTabs,
    planInspectSections,
    searchLibrary,
    shutdownOrganizeStatus,
  };
});
