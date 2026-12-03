'use strict';

/**
 * 会话新鲜度与确认框文案（无 Node 内置依赖，主进程与渲染进程共用）。
 *
 * 规则写清楚，供选取与界面一起遵守：
 * - 每个浏览器配置只采用能代表「当前会话」的那一份 Session_* / Current Session。
 *   不用 Tabs_*，也不把 Last Session 当成此刻正在打开。
 * - 当前文件被占用时，只尝试读这一份；只有备用文件与当前文件的时间差不超过
 *   SESSION_ROTATION_GRACE_MS（6 小时，视为同一次轮换）时才允许回退。
 *   不得把数天或数月前的旧 Session_ 当成主结果。
 * - 归入「此刻正在打开」主树：文件正被占用（浏览器很可能在用），或最近
 *   CURRENT_SESSION_MAX_IDLE_MS（48 小时）内写过盘。锁定中、几小时未刷盘
 *   仍算当前。
 * - 未被占用、且超过 48 小时未写入的配置视为旧档：排除出主树，可放进默认
 *   折叠的「可能是旧档、很久没活动的配置」。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubSessionFreshness = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const CURRENT_SESSION_MAX_IDLE_MS = 48 * 60 * 60 * 1000;
  const SESSION_ROTATION_GRACE_MS = 6 * 60 * 60 * 1000;
  const ARCHIVE_SECTION_LABEL = '可能是旧档、很久没活动的配置';

  function withinRotationGrace(newest, candidate) {
    if (!newest || !candidate) return false;
    const newestM = Number(newest.mtime);
    const candM = Number(candidate.mtime);
    if (!Number.isFinite(newestM) || !Number.isFinite(candM)) return false;
    const dt = newestM - candM;
    return dt >= 0 && dt <= SESSION_ROTATION_GRACE_MS;
  }

  function classifySessionPreview(origin, now) {
    const when = now != null ? Number(now) : Date.now();
    const mtime = origin && Number(origin.sourceMtime);
    const ageMs = Number.isFinite(mtime) ? (when - mtime) : Infinity;
    const locked = !!(origin && origin.locked);
    const lastSession = !!(origin && origin.lastSession);

    if (lastSession) {
      return { role: 'archive', reason: 'last-session', ageMs };
    }
    if (locked && ageMs <= CURRENT_SESSION_MAX_IDLE_MS + SESSION_ROTATION_GRACE_MS) {
      return { role: 'current', reason: 'locked', ageMs };
    }
    if (locked) {
      return { role: 'archive', reason: 'locked-but-idle', ageMs };
    }
    if (ageMs <= CURRENT_SESSION_MAX_IDLE_MS) {
      return { role: 'current', reason: 'fresh', ageMs };
    }
    return { role: 'archive', reason: 'idle', ageMs };
  }

  function partitionSessionPreviews(previews, now) {
    const current = [];
    const archives = [];
    for (const p of previews || []) {
      if (!p) continue;
      const origin = p.origin || p;
      const freshness = classifySessionPreview(origin, now);
      const row = Object.assign({}, p, { freshness });
      if (freshness.role === 'current') current.push(row);
      else archives.push(row);
    }
    return { current, archives };
  }

  function shortPreviewWarning(origin) {
    const o = origin || {};
    if (o.lastSession) return '这是上次退出时的会话，不是正在运行中的页签。';
    if (o.incompleteNewest) return '当前会话文件不完整，已改用较近的轮换文件。这可能不是此刻页签条。';
    if (o.locked && o.stale) return '当前会话可能被占用，已改用较近的轮换文件。读到的内容可能不完整。';
    if (o.locked) return '当前会话可能被浏览器占用，读到的内容可能不完整。';
    if (o.racy) return '读盘时文件仍在变化，内容可能不完整。';
    if (o.truncated) return '文件末尾可能不完整，已保留已读到的部分。';
    if (o.stale) return '这可能不是此刻页签条。';
    return '';
  }

  function formatSourceClock(mtime) {
    if (!mtime) return '';
    const d = new Date(Number(mtime));
    if (Number.isNaN(+d)) return '';
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function previewSourceDetails(preview) {
    const o = (preview && preview.origin) || preview || {};
    const base = o.sourceFileBase || '';
    const when = formatSourceClock(o.sourceMtime);
    const name = [preview && preview.browserName, preview && preview.profile].filter(Boolean).join(' · ');
    const bits = [];
    if (name) bits.push(name);
    if (base) bits.push(base);
    if (when) bits.push('文件时间 ' + when);
    if (o.locked) bits.push('可能被占用');
    if (o.lastSession) bits.push('上次会话');
    if (o.stale || o.incompleteNewest) bits.push('曾回退到轮换文件');
    return bits.join(' · ');
  }

  function defaultConfirmIntro(plan) {
    if (plan && (plan.persistVia === 'extension' || plan.recentlySeen)) {
      return '将请扩展保存此刻打开的页签。保存完成前不会关闭任何页签。不能保护未保存的表单，也不会结束整个浏览器进程。';
    }
    return '未配对扩展时，读取的是 Chrome / Edge 的当前会话文件，可能不是此刻正在看的页签。保存完成前不会关闭任何页签。未配对时不能按页签精确关闭，也不能保护未保存的表单，不会结束整个浏览器进程。';
  }

  function assembleSessionConfirmView({ plan, previews, now, intro } = {}) {
    const { current, archives } = partitionSessionPreviews(previews, now);
    const detailsLines = [];
    for (const row of current.concat(archives)) {
      const line = previewSourceDetails(row);
      if (line) detailsLines.push(line);
    }
    const currentWarnings = current
      .map((p) => ({
        key: p.key || [p.browserName, p.profile].filter(Boolean).join('::'),
        text: shortPreviewWarning(p.origin),
      }))
      .filter((w) => w.text);
    return {
      intro: intro || defaultConfirmIntro(plan),
      current,
      archives,
      currentWarnings,
      detailsLines,
      detailsLabel: '详情',
      archiveSectionLabel: ARCHIVE_SECTION_LABEL,
      archiveSectionCollapsed: true,
      confirmLabel: '确认保存这份会话快照',
      confirmDanger: false,
    };
  }

  function defaultUiMentionsSessionId(text) {
    return /Session_\d{6,}/.test(String(text || '')) || /文件时间\s*\d{4}-\d{2}-\d{2}/.test(String(text || ''));
  }

  return {
    CURRENT_SESSION_MAX_IDLE_MS,
    SESSION_ROTATION_GRACE_MS,
    ARCHIVE_SECTION_LABEL,
    withinRotationGrace,
    classifySessionPreview,
    partitionSessionPreviews,
    shortPreviewWarning,
    formatSourceClock,
    previewSourceDetails,
    defaultConfirmIntro,
    assembleSessionConfirmView,
    defaultUiMentionsSessionId,
  };
});
