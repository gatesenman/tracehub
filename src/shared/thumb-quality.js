'use strict';

/**
 * 判断网页快照是否“没有可读内容”。
 * 用于拒绝把未绘制完成的纯黑/纯白帧存成有效缩略图，
 * 同时保留 X 等暗色站点里仍有文字和控件的真实截图。
 *
 * 可在 Node 测试、主进程和渲染进程共用（UMD）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubThumbQuality = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const NEAR_BLACK = 24;
  const NEAR_WHITE = 247;
  const FLAT_STD = 5;
  const DARK_MEAN = 20;
  const DARK_SHARE = 0.985;
  const LIGHT_MEAN = 235;
  const LIGHT_SHARE = 0.985;
  const SAMPLE_CAP = 20000;

  function luma(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function isUninformative(stats) {
    if (!stats || !stats.count) return 'empty';
    if (stats.std < FLAT_STD) return 'flat';
    if (stats.mean < DARK_MEAN && stats.nearBlack >= DARK_SHARE) return 'near-black';
    if (stats.mean > LIGHT_MEAN && stats.nearWhite >= LIGHT_SHARE) return 'near-white';
    return null;
  }

  /**
   * @param {number} width
   * @param {number} height
   * @param {ArrayLike<number>} data  像素字节（RGBA 或 BGRA）
   * @param {{ order?: 'rgba'|'bgra', channels?: number }} [opts]
   */
  function assessPixels(width, height, data, opts) {
    const order = (opts && opts.order) || 'rgba';
    const channels = (opts && opts.channels) || 4;
    const n = Math.max(0, Math.floor(Number(width) || 0) * Math.floor(Number(height) || 0));
    if (!n || !data || data.length < n * channels) {
      return { ok: false, reason: 'empty', mean: 0, std: 0, nearBlack: 1, nearWhite: 0, count: 0 };
    }
    const ri = order === 'bgra' ? 2 : 0;
    const gi = 1;
    const bi = order === 'bgra' ? 0 : 2;
    const step = n > SAMPLE_CAP ? Math.ceil(n / SAMPLE_CAP) : 1;
    let sum = 0;
    let sum2 = 0;
    let nearBlack = 0;
    let nearWhite = 0;
    let count = 0;
    for (let i = 0; i < n; i += step) {
      const o = i * channels;
      const L = luma(data[o + ri], data[o + gi], data[o + bi]);
      sum += L;
      sum2 += L * L;
      if (L < NEAR_BLACK) nearBlack += 1;
      if (L > NEAR_WHITE) nearWhite += 1;
      count += 1;
    }
    const mean = sum / count;
    const variance = Math.max(0, sum2 / count - mean * mean);
    const std = Math.sqrt(variance);
    const stats = {
      mean,
      std,
      nearBlack: nearBlack / count,
      nearWhite: nearWhite / count,
      count,
    };
    const reason = isUninformative(stats);
    return Object.assign({ ok: !reason, reason }, stats);
  }

  function isUsefulThumb(stats) {
    return !!(stats && stats.ok);
  }

  return {
    NEAR_BLACK,
    NEAR_WHITE,
    FLAT_STD,
    DARK_MEAN,
    DARK_SHARE,
    LIGHT_MEAN,
    LIGHT_SHARE,
    luma,
    isUninformative,
    assessPixels,
    isUsefulThumb,
  };
});
