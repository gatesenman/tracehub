'use strict';

/**
 * 关机前一键整理：先成功持久化当前打开的页签，再同步并整理最近浏览历史，
 * 最后在用户确认后才考虑关闭。不能保护未保存表单；默认不结束整个浏览器进程。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubEndOfDay = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const CAPTURE_WAIT_MS = 45 * 1000;

  function planEndOfDay(bridge, now) {
    const recentlySeen = !!(bridge && bridge.recentlySeen);
    const listening = !!(bridge && bridge.listening);
    return {
      persistVia: recentlySeen ? 'extension' : 'session-file',
      canPreciseClose: recentlySeen,
      closeVia: recentlySeen ? 'extension-tab-close' : 'manual',
      captureWaitMs: CAPTURE_WAIT_MS,
      listening: !!listening,
      recentlySeen,
      persistHonesty: recentlySeen
        ? '已配对扩展时，将请扩展保存此刻真实已打开的页签（默认跳过隐身窗口）。只有保存成功后才允许关闭。保存完成前不会关闭任何页签。'
        : '未配对扩展。将读取 Chrome / Edge 当前会话文件里已写盘的页签。这可能不是此刻页签条。请先预览确认再保存。保存成功前不会关闭任何页签。',
      organizeNote: '保存后会同步最近一段浏览历史，归入今日和时间树，并用本地域名规则做一次分类总览，方便以后找回。',
      closeHonesty: recentlySeen
        ? '快照成功保存到本机后，需要你再次确认并勾选「未保存表单可能丢失」，才会请扩展按页签核对后关闭。不会结束整个浏览器进程，也不能保护未保存的表单或文档。'
        : '未配对扩展，不能精确关闭浏览器页签，也不会结束整个浏览器进程。保存并整理历史后，请自己在浏览器里关闭窗口；或先安装并配对扩展后再用一键关闭。',
    };
  }

  function persistAllowsClose(persist) {
    if (!persist || !persist.ok || !persist.persisted) {
      return {
        allowed: false,
        reason: 'persist-failed',
        via: 'none',
        message: (persist && persist.error)
          ? ('页签未能成功保存到本机：' + persist.error + ' 已中止关闭，浏览器里的页签都还开着。')
          : '页签尚未成功保存到本机，已中止关闭。浏览器里的页签都还开着。',
      };
    }
    if (persist.source !== 'extension' || !persist.extensionId) {
      return {
        allowed: false,
        reason: 'no-precise-close',
        via: 'manual',
        message: '这份快照不是由已配对扩展写入的，不能按页签精确关闭。不会结束整个浏览器进程，也不会假装已经关掉。',
        alternatives: unpairedCloseAlternatives(),
      };
    }
    return { allowed: true, reason: 'ok', via: 'extension-tab-close' };
  }

  function unpairedCloseAlternatives() {
    return [
      '快照和最近浏览历史已留在 TraceHub，可在「页签快照」以及「今日 / 时间树」里找回。',
      '请自己在 Chrome 或 Edge 里关闭窗口。这样网页才更有机会提示未保存的表单。',
      '若希望下次能一键按页签关闭，请安装并配对配套扩展。',
    ];
  }

  function closeConfirmCopy(persist, organize) {
    const tabs = persist && persist.tabCount != null ? persist.tabCount : 0;
    const org = organizeSummaryText(organize);
    return {
      title: '确认关闭已保存的页签？',
      body: '已成功保存 ' + tabs + ' 个页签到本机。' + (org ? org + ' ' : '')
        + '接下来将请扩展按页签核对后关闭。不能保护未保存的表单、文档或滚动位置；关闭时可能不会弹出网页自己的“离开此页”提示。不会结束整个浏览器进程。',
      ackLabel: '我已了解：未保存的表单或文档可能会丢失。',
      confirmLabel: '确认关闭这些页签',
      cancelLabel: '取消，只保留快照和历史',
    };
  }

  function organizeSummaryText(organize) {
    if (!organize || !organize.ok) return '';
    const parts = [];
    if (organize.day) parts.push(organize.day);
    if (organize.visits != null) parts.push(organize.visits + ' 次访问');
    if (organize.distinctUrls != null) parts.push(organize.distinctUrls + ' 个网页');
    if (organize.distinctDomains != null) parts.push(organize.distinctDomains + ' 个网站');
    return parts.length ? ('最近历史已整理到今日（' + parts.join('，') + '）。') : '最近浏览历史已尝试同步到今日和时间树。';
  }

  function pickPreferredSessionProfile(profiles) {
    const usable = (profiles || []).filter((p) => p && p.hasSessionFiles);
    if (!usable.length) return null;
    const def = usable.find((p) => String(p.profile || '') === 'Default');
    return def || usable[0];
  }

  function actionButtonLabel() {
    return '关闭浏览器并记录';
  }

  function actionButtonTitle() {
    return '关闭浏览器并记录：先保存当前打开的页签，再整理最近浏览历史，只有保存成功并经你确认后才考虑关闭。不能保护未保存表单，也不会结束整个浏览器进程。';
  }

  function failedPersistStopsClose(message) {
    return {
      ok: false,
      closed: false,
      message: message || '保存失败，已中止关闭。浏览器里的页签都还开着。',
    };
  }


  function confirmPreviewCopy(plan) {
    if (plan && plan.persistVia === 'extension') {
      return '将请扩展保存此刻打开的页签。保存完成前不会关闭任何页签。不能保护未保存的表单，也不会结束整个浏览器进程。';
    }
    return '未配对扩展时，读取的是 Chrome / Edge 的当前会话文件，可能不是此刻正在看的页签。保存完成前不会关闭任何页签。未配对时不能按页签精确关闭，也不能保护未保存的表单，不会结束整个浏览器进程。';
  }

  return {
    CAPTURE_WAIT_MS,
    planEndOfDay,
    persistAllowsClose,
    unpairedCloseAlternatives,
    closeConfirmCopy,
    confirmPreviewCopy,
    organizeSummaryText,
    pickPreferredSessionProfile,
    actionButtonLabel,
    actionButtonTitle,
    failedPersistStopsClose,
  };
});
