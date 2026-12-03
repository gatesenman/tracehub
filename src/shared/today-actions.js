'use strict';

/**
 * 今日顶栏五个操作的文案与预览/同步/AI 流程说明（无 Node 内置依赖）。
 * 五个入口都保留在顶栏，不收进菜单。用语要让人一点就懂各自做什么。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubTodayActions = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const HISTORY_REOPEN_BATCH = 30;
  const HISTORY_REOPEN_MAX = 200;

  function planTodayHeaderActions(opts) {
    const hasAiKey = !!(opts && opts.hasAiKey);
    return {
      primary: [{
        id: 'eod',
        label: '关闭浏览器并记录',
        kind: 'primary',
        title: '先保存当前打开的页签，再整理最近浏览历史，只有保存成功并经你确认后才考虑关闭。不能保护未保存表单，也不会结束整个浏览器进程。',
      }],
      secondary: [
        {
          id: 'reopen',
          label: '重开今日访问过的页面',
          kind: 'secondary',
          title: '根据今日浏览历史，按网址去重后先预览数量和清单，确认再打开。不会把每一次访问都当成新标签。不是恢复当前已打开的页签。',
        },
        {
          id: 'save-only',
          label: '只保存已打开的页签，不关闭',
          kind: 'secondary',
          title: '只把当前打开的页签存成快照，到这一步为止，不会关闭任何页签。未配对扩展时改为读取会话文件，请先预览再确认。',
        },
        {
          id: 'repair',
          label: '重新同步这一天',
          kind: 'secondary',
          title: '从 Chrome / Edge 现存历史把今天缺失或异常的访问补进软件。完成后会说明新补入了多少条，或其实没有新数据。已有记录不会被删掉。',
        },
        {
          id: 'curate',
          label: hasAiKey ? 'AI 整理今日历史' : '整理今日历史（本地规则）',
          kind: 'secondary',
          title: hasAiKey
            ? '将先说明会把标题和网址发到你配置的 AI 接口；你确认后才发送。失败时回退到本地分类。'
            : '未配置 AI 密钥。点下去会先说明：可用本地域名规则筛选值得收藏的页面，不会把记录发到外部。也可去设置里配置 AI。',
        },
      ],
      overflow: { label: '更多', items: [] },
    };
  }

  function planHistoryReopenPreview(pages, opts) {
    const options = opts || {};
    const batchSize = options.batchSize || HISTORY_REOPEN_BATCH;
    const maxUrls = options.maxUrls || HISTORY_REOPEN_MAX;
    const offset = Math.max(0, Number(options.offset) || 0);
    const visitCount = options.visitCount != null ? Number(options.visitCount) : null;
    const label = options.label || '今日';
    const seen = new Set();
    const unique = [];
    for (const p of pages || []) {
      const url = typeof p === 'string' ? p : (p && p.url);
      if (!url || !/^https?:/i.test(String(url))) continue;
      const key = String(url);
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push({
        url: key,
        title: (p && p.title) || key,
      });
    }
    const remainingAll = Math.max(0, unique.length - offset);
    // 单次确认最多打开 min(batch, 200)；200 是安全上限，不是今日总数。
    const thisCap = Math.min(batchSize, maxUrls, remainingAll);
    const batch = unique.slice(offset, offset + thisCap);
    const remainingAfter = unique.length - offset - batch.length;
    const visitNote = (visitCount != null && visitCount > unique.length)
      ? `今日共 ${visitCount} 次访问，按网址去重后 ${unique.length} 个页面。`
      : `按网址去重后 ${unique.length} 个页面。`;
    let intro = `${label}：${visitNote}将先预览再打开，不会把每一次访问都当成新标签。`;
    if (!unique.length) intro = `${label}：没有可打开的 http(s) 历史网址。`;
    else if (remainingAfter > 0) {
      intro += `本批最多打开 ${thisCap} 个（安全上限 ${maxUrls} 个，不是全部数量）。其后还剩 ${remainingAfter} 个，可继续打开。`;
    } else if (unique.length > batchSize) {
      intro += `本批打开剩余 ${thisCap} 个。`;
    } else {
      intro += `将打开这 ${unique.length} 个网址。`;
    }
    intro += '这是根据浏览历史打开网址，不是恢复当前已打开的页签、窗口、分组或登录状态。';
    const confirmLabel = !unique.length
      ? '没有可打开的网址'
      : (remainingAll > thisCap
        ? `打开本批（${thisCap} 个）`
        : `打开这 ${thisCap} 个网址`);
    return {
      label,
      visitCount: visitCount,
      uniqueCount: unique.length,
      pages: unique,
      offset,
      batch,
      batchSize,
      maxUrls,
      remainingAfter,
      hasMore: remainingAfter > 0,
      intro,
      confirmLabel,
      disclaimer: '这是根据浏览历史打开网址，不是恢复当前已打开的页签。',
    };
  }

  function historyReopenResultText(result) {
    const r = result || {};
    const opened = r.opened || 0;
    const failed = r.failed || 0;
    const remaining = r.remaining || 0;
    const eligible = r.eligibleUrlCount;
    const parts = [];
    if (failed) parts.push(`已打开 ${opened} 个，${failed} 个未能打开`);
    else parts.push(`已打开 ${opened} 个`);
    if (eligible != null) parts.push(`去重后共 ${eligible} 个`);
    if (remaining) parts.push(`还剩 ${remaining} 个可继续打开`);
    else parts.push('没有待续开的网址');
    return parts.join('。') + '。这不是恢复当时的窗口、分组或登录状态。';
  }

  function repairDayResultText(r, day) {
    const target = day || (r && r.day) || '这一天';
    if (!r) return '重新同步没有返回结果。';
    if (r.skipped === 'onboarding') return '请先完成引导后再重新同步。';
    if (r.skipped === 'busy') return '正在同步中，请稍后再试。';
    if (r.skipped === 'not-running') return '同步引擎尚未启动，暂时不能重新同步。';
    if (r.skipped === 'bad-day') return '日期无效，无法重新同步。';
    if (r.skipped) return '当前无法重新同步这一天。';
    const n = r.inserted || 0;
    const after = r.hubAfter;
    const errors = r.errors || [];
    let msg;
    if (n > 0) {
      msg = `已重新同步 ${target}：新补入 ${n} 条访问` + (after != null ? `，这一天现在共 ${after} 条` : '') + '。';
    } else {
      msg = `已重新同步 ${target}：没有发现需要补入的新访问` + (after != null ? `（这一天仍是 ${after} 条）` : '。浏览器历史与本机记录一致。');
    }
    if (errors.length) {
      msg += ' 部分浏览器读取失败：' + errors.map((e) => {
        const who = [e.browser, e.profile].filter(Boolean).join(' ');
        return (who ? who + '：' : '') + (e.error || '读取失败');
      }).join('；') + '。';
    }
    return msg;
  }

  function curateGateCopy(hasAiKey) {
    if (hasAiKey) {
      return {
        needsConfirm: true,
        title: '将使用你配置的 AI 接口整理今日历史',
        body: '确认后，会把今日网页的标题、网址和摘要发到你在设置里配置的 AI 接口，用于挑选收藏建议。不会在未确认时外发。若 AI 失败，会改用本地域名规则整理，并如实说明。',
        confirmLabel: '确认发送并整理',
        cancelLabel: '取消',
      };
    }
    return {
      needsConfirm: true,
      title: '未配置 AI 密钥',
      body: '还没有配置 AI 密钥，不会把浏览记录发到外部。可以用本地域名规则筛选值得收藏的页面；也可以先去设置里填写密钥后再用 AI。',
      confirmLabel: '用本地规则整理',
      cancelLabel: '取消',
      settingsLabel: '去设置',
    };
  }

  function curateResultBanner(result) {
    const r = result || {};
    if (r.fallbackLocal && r.reason === 'ai-failed') {
      return 'AI 未能完成（' + (r.error || '接口失败') + '），已改用本地域名规则整理。';
    }
    if (r.fallbackLocal || r.usedAi === false) {
      return '未使用外部 AI，已用本地域名规则整理。浏览记录没有外发。';
    }
    if (r.usedAi) {
      return `已用 AI 从 ${r.candidates || 0} 个网页中挑出 ${(r.items && r.items.length) || 0} 条建议。请勾选后确认才会收藏。`;
    }
    return '';
  }

  function saveOnlyButtonLabel() {
    return '只保存已打开的页签，不关闭';
  }

  function saveOnlyIntro(plan) {
    if (plan && plan.persistVia === 'extension') {
      return '只会保存此刻打开的页签，不会关闭任何页签。保存后会尝试整理最近浏览历史。不能保护未保存的表单，也不会结束整个浏览器进程。';
    }
    return '只会保存，不会关闭任何页签。未配对扩展时，读取的是 Chrome / Edge 的当前会话文件，可能不是此刻正在看的页签。保存后会尝试整理最近浏览历史。不能保护未保存的表单，也不会结束整个浏览器进程。';
  }

  return {
    HISTORY_REOPEN_BATCH,
    HISTORY_REOPEN_MAX,
    planTodayHeaderActions,
    planHistoryReopenPreview,
    historyReopenResultText,
    repairDayResultText,
    curateGateCopy,
    curateResultBanner,
    saveOnlyButtonLabel,
    saveOnlyIntro,
  };
});
