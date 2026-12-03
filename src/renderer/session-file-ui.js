'use strict';

/**
 * Pure copy/helpers for the extension-free session-file snapshot entry.
 * No DOM. Node tests and the renderer share this module (UMD).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubSessionFileUi = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function entryTitle() {
    return '从会话文件读取页签（无需扩展）';
  }

  function entryIntro() {
    return '可以先不装扩展（无需扩展）：在你确认后，只读 Chrome 或 Edge 配置里的会话文件，预览再保存为本地快照。这不是此刻页签条的实时同步；若文件被占用，可能只能读到较旧的存档，或读取失败。应用不会结束浏览器进程，也不会从浏览历史猜测活动页签。Firefox 本轮不在范围内。扩展仍是可选增强：用于更接近实时的页签、按分组/固定恢复，以及按 tabId 核对后关闭。';
  }

  function saveConfirmLabel() {
    return '确认保存这份会话快照';
  }

  function previewFirstHint() {
    return '请先选择 Chrome 或 Edge 的配置并预览，确认内容后再保存。不会自动采集。';
  }

  function sourceLabel(snapshot) {
    const s = snapshot && snapshot.source;
    if (s === 'session-file') return '会话文件（无需扩展）';
    if (s === 'file-import') return 'JSON 导入';
    if (s === 'extension') return '扩展';
    return s || '未知来源';
  }

  function sourceBadgeText(snapshot) {
    const origin = snapshot && snapshot.origin;
    const base = sourceLabel(snapshot);
    if (snapshot && snapshot.source === 'session-file' && origin) {
      if (origin.lastSession && !origin.stale && !origin.locked) {
        return `${base} · 上次会话`;
      }
      if (origin.racy) {
        return `${base} · 读盘时文件仍在变化`;
      }
      if (origin.stale || origin.locked || origin.incompleteNewest) {
        return origin.sourceMtime
          ? `${base} · 旧档，不是此刻页签条`
          : `${base} · 可能不是此刻页签条`;
      }
    }
    return base;
  }

  function restoreButtonLabel(snapshot) {
    if (snapshot && snapshot.source === 'session-file') return '按窗口重新打开网址…';
    return '按组恢复…';
  }

  function closeDisabledReason(snapshot) {
    if (!snapshot) return '没有指定快照';
    if (snapshot.source === 'session-file') {
      return '会话文件快照不能按 tabId 关闭浏览器里的页签（即使文件里写了 id 也不会发出关闭指令）。请在浏览器中手动关闭，或使用配对扩展采集后再关闭。';
    }
    if (snapshot.source === 'file-import' || !snapshot.extensionId) {
      return '导入的快照没有对应的扩展会话，不能远程关闭页签。请在浏览器里手动关闭。';
    }
    if (snapshot.closeStatus === 'done') return '这些页签已经关闭过，无需重复关闭';
    return '';
  }

  function canOfferPreciseClose(snapshot) {
    return !!(snapshot && snapshot.source === 'extension' && snapshot.extensionId && snapshot.persisted && snapshot.closeStatus !== 'done');
  }

  function needsLargeReopenConfirm(plan) {
    if (!plan) return false;
    if (plan.needsSecondConfirm) return true;
    const n = plan.urlCount != null ? plan.urlCount : plan.total;
    return Number(n) >= 30;
  }

  function largeReopenConfirmText(plan, snapshot) {
    const n = (plan && (plan.urlCount || plan.total)) || 0;
    const w = (plan && plan.windowCount) || 0;
    const base = plan && plan.secondConfirmText
      ? plan.secondConfirmText
      : `即将一次性按窗口打开 ${n} 个网址（${w} 个窗口）。数量较多，需要再次确认后才会启动浏览器。无法恢复分组、固定、登录或表单。`;
    const extra = [restoreOriginWarning(snapshot), restoreLimitsNote(plan)].filter(Boolean).join(' ');
    return extra ? `${base} ${extra}` : base;
  }

  function restoreHonesty(snapshot) {
    if (snapshot && snapshot.source === 'session-file') {
      return '将按窗口在目标浏览器中重新打开网址，不能恢复标签分组、固定状态、窗口位置、登录状态、未提交表单或滚动位置。这不是扩展按布局恢复。';
    }
    return '将请配对扩展按窗口和分组打开网址。不能恢复登录状态、未提交表单或滚动位置。';
  }

  function restoreOriginWarning(snapshot) {
    const o = snapshot && snapshot.origin;
    if (!snapshot || snapshot.source !== 'session-file' || !o) return '';
    if (o.racy) return '保存时会话文件仍在变化，打开的内容可能不完整。';
    if (o.lastSession && !o.stale && !o.locked) return '这份快照来自「上次会话」文件，打开的不一定是此刻页签条。';
    if (o.stale || o.locked || o.incompleteNewest) return '这份快照来自锁定或较旧的存档，打开的不是此刻页签条。';
    if (o.truncated) return '这份快照的会话文件曾被截断，页签可能不完整。';
    return '';
  }

  function restoreLimitsNote(plan) {
    const pinned = (plan && plan.pinnedRecorded) || 0;
    const grouped = (plan && plan.groupRecorded) || 0;
    const parts = [];
    if (pinned) parts.push(`记录到 ${pinned} 个固定页签，重新打开后不会保持固定`);
    if (grouped) parts.push(`记录到 ${grouped} 个带分组的页签，不会恢复标签分组`);
    return parts.length ? (parts.join('。') + '。') : '';
  }

  function emptyWorkspaceHint() {
    return '还没有保存过页签。先把当前打开的页面存下来。';
  }

  function emptyWorkspaceButton() {
    return '保存当前打开的页签';
  }

  function workspaceHeroCopy(paired) {
    return {
      title: '关机前整理',
      lead: '先保存打开的页签，再整理最近的浏览记录，最后经你确认才考虑关闭。',
      honesty: paired
        ? '不能保护未保存的表单。关闭时可能不会弹出“离开此页”，也不会结束整个浏览器进程。'
        : '未装扩展时，保存的可能不是此刻正在看的页签，也不能替你精确关闭。请保存后自己在浏览器里关窗口。不能保护未保存的表单。',
      primary: '关闭浏览器并记录',
      moreLabel: '更多选项 / 装扩展',
    };
  }

  function todaySaveOpenTabsTitle() {
    return '已配对扩展时，保存此刻真实已打开的页签。未配对时改为从 Chrome / Edge 会话文件读取已写盘的页签，先预览再确认保存。这不是浏览历史，也可能不是此刻页签条。';
  }

  function todaySaveOpenTabsUnpairedHint() {
    return '未配对扩展。改为从会话文件读取已写盘的页签，请先预览再确认保存。这不是此刻页签条的实时同步。';
  }

  function previewHonestyTone(origin, preview) {
    const o = origin || (preview && preview.origin) || {};
    const p = preview || {};
    if (p.stale || p.locked || o.stale || o.locked || o.lastSession || o.racy || o.incompleteNewest || o.truncated) {
      return 'warn';
    }
    return 'muted';
  }

  function isRestorableHttp(url) {
    try {
      const u = new URL(String(url || ''));
      return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password;
    } catch (e) {
      return false;
    }
  }

  function restorePlanSummary(plan) {
    if (!plan) return '';
    const eligible = plan.eligibleUrlCount != null ? plan.eligibleUrlCount : (plan.urlCount || plan.total || 0);
    const batch = plan.urlCount != null ? plan.urlCount : (plan.total || 0);
    const windowsTotal = plan.totalWindows != null ? plan.totalWindows : (plan.windowCount || 0);
    const windowsBatch = plan.windowCount || 0;
    const remaining = plan.remaining || 0;
    const offset = plan.offset || 0;
    let text = `全部可恢复 ${eligible} 个网址（${windowsTotal} 个窗口）。本批将打开 ${batch} 个（${windowsBatch} 个窗口）`;
    if (offset) text += `，从第 ${offset + 1} 个起`;
    text += '。';
    if (remaining) text += ` 其余 ${remaining} 个可在本批之后继续打开。`;
    if (plan.skippedNonHttp) text += ` 另有 ${plan.skippedNonHttp} 个不是可打开的 http(s) 网址。`;
    if (plan.needsSecondConfirm) text += ' 数量较多，确认后还会再问一次。';
    const limits = restoreLimitsNote(plan);
    if (limits) text += ' ' + limits;
    return text;
  }

  function shouldOfferNextSessionReopen(plan, result) {
    if (result && result.ok === false && !result.needsSecondConfirm) return false;
    const p = (result && result.plan) || plan;
    if (!p || (p.via && p.via !== 'session-file-window-reopen')) return false;
    return Number(p.remaining || 0) > 0;
  }

  function continueSessionReopenText(plan) {
    const remaining = (plan && plan.remaining) || 0;
    const cap = (plan && plan.maxUrls) || 200;
    const next = Math.min(remaining, cap);
    let text = `上一批已请目标浏览器打开网址。还剩 ${remaining} 个网址，是否继续按窗口打开下一批（本批最多 ${next} 个）？不能追加到已经打开的窗口里，会再开新窗口。无法恢复分组、固定、登录或表单。`;
    if (next >= 30) text += ' 数量较多，确认后就会启动浏览器。';
    return text;
  }

  function resumeOffsetFromSnapshot(snapshot) {
    let offset = 0;
    let eligible = 0;
    let stopped = false;
    for (const w of (snapshot && snapshot.windows) || []) {
      for (const t of w.tabs || []) {
        if (!isRestorableHttp(t && t.url)) continue;
        eligible += 1;
        if (stopped) continue;
        const st = t.restoreStatus;
        if (st === 'opened' || st === 'failed') offset += 1;
        else stopped = true;
      }
    }
    return { offset, eligibleUrlCount: eligible, remaining: Math.max(0, eligible - offset) };
  }

  function continueButtonLabel(resume) {
    const n = resume && resume.remaining;
    if (!n) return '';
    return `继续打开剩余 ${n} 个网址…`;
  }

  function tabRestoreStatusLabel(tab, snapshot) {
    const st = tab && tab.restoreStatus;
    const session = !!(snapshot && snapshot.source === 'session-file');
    if (st === 'queued') return { text: '等待扩展执行', tone: '' };
    if (st === 'failed') return { text: session ? '打开失败' : '恢复失败', tone: 'fail' };
    if (st === 'opened') return { text: '已打开', tone: 'ok' };
    if (session && isRestorableHttp(tab && tab.url)) {
      const resume = resumeOffsetFromSnapshot(snapshot);
      if (resume.offset > 0 && resume.remaining > 0) {
        return { text: '未打开（可继续）', tone: 'muted' };
      }
    }
    return null;
  }

  function profileListStatus(profiles, scope) {
    const list = Array.isArray(profiles) ? profiles : [];
    const usable = list.filter((p) => p && p.hasSessionFiles);
    if (!list.length) {
      return {
        tone: 'muted',
        canPreview: false,
        text: '没有发现 Chrome / Edge 配置目录。Firefox 本轮不在范围内。也可以稍后安装扩展。',
      };
    }
    if (!usable.length) {
      return {
        tone: 'warn',
        canPreview: false,
        text: '找到了配置目录，但其中没有可读取的会话文件。不会把空列表当作成功。Firefox 本轮不在范围内。',
      };
    }
    return {
      tone: 'muted',
      canPreview: true,
      text: scope || '请选择配置，先预览再决定是否保存。',
    };
  }

  return {
    entryTitle,
    entryIntro,
    saveConfirmLabel,
    previewFirstHint,
    sourceLabel,
    sourceBadgeText,
    restoreButtonLabel,
    closeDisabledReason,
    canOfferPreciseClose,
    restoreHonesty,
    restoreOriginWarning,
    restoreLimitsNote,
    needsLargeReopenConfirm,
    largeReopenConfirmText,
    emptyWorkspaceHint,
    emptyWorkspaceButton,
    workspaceHeroCopy,
    todaySaveOpenTabsTitle,
    todaySaveOpenTabsUnpairedHint,
    previewHonestyTone,
    profileListStatus,
    restorePlanSummary,
    shouldOfferNextSessionReopen,
    continueSessionReopenText,
    resumeOffsetFromSnapshot,
    continueButtonLabel,
    tabRestoreStatusLabel,
  };
});
