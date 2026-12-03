'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const q = require('../src/shared/thumb-quality');

function fill(width, height, rgb, order = 'rgba') {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    if (order === 'bgra') {
      data[o] = rgb[2];
      data[o + 1] = rgb[1];
      data[o + 2] = rgb[0];
      data[o + 3] = 255;
    } else {
      data[o] = rgb[0];
      data[o + 1] = rgb[1];
      data[o + 2] = rgb[2];
      data[o + 3] = 255;
    }
  }
  return data;
}

function paint(width, height, bg, points) {
  const data = fill(width, height, bg);
  for (const [x, y, rgb] of points) {
    const o = (y * width + x) * 4;
    data[o] = rgb[0];
    data[o + 1] = rgb[1];
    data[o + 2] = rgb[2];
  }
  return data;
}

describe('thumb quality: reject uninformative captures, keep dark pages with content', () => {
  it('rejects uniform black, near-black, white and mid-gray frames', () => {
    const cases = [
      [0, 0, 0],
      [15, 17, 21], // #0f1115-ish
      [5, 5, 5],
      [255, 255, 255],
      [250, 250, 250],
      [80, 80, 80],
    ];
    for (const rgb of cases) {
      const stats = q.assessPixels(80, 50, fill(80, 50, rgb));
      assert.equal(stats.ok, false, `expected reject for ${rgb}: ${JSON.stringify(stats)}`);
    }
  });

  it('rejects a nearly black frame even with a little sensor-like noise', () => {
    const data = fill(80, 50, [8, 8, 8]);
    // ~0.8% slightly brighter pixels, still no usable page content
    for (let i = 0; i < 30; i++) {
      const o = i * 4;
      data[o] = 22;
      data[o + 1] = 22;
      data[o + 2] = 24;
    }
    const stats = q.assessPixels(80, 50, data);
    assert.equal(stats.ok, false);
    assert.ok(stats.reason === 'flat' || stats.reason === 'near-black', stats.reason);
  });

  it('keeps a dark-theme page that still has light text and chrome', () => {
    // Approximate an X-like dark page: mostly #15202b with enough white/blue UI pixels.
    const data = fill(80, 50, [21, 32, 43]);
    let n = 0;
    for (let y = 4; y < 46; y += 3) {
      for (let x = 8; x < 72; x += 5) {
        const o = (y * 80 + x) * 4;
        data[o] = 230;
        data[o + 1] = 230;
        data[o + 2] = 235;
        n++;
      }
    }
    assert.ok(n > 80);
    const stats = q.assessPixels(80, 50, data);
    assert.equal(stats.ok, true, JSON.stringify(stats));
    assert.ok(stats.mean < 60, stats.mean);
    assert.ok(stats.std >= q.FLAT_STD, stats.std);
  });

  it('keeps a normal light webpage', () => {
    const data = fill(80, 50, [245, 245, 245]);
    for (let y = 6; y < 44; y++) {
      for (let x = 10; x < 70; x++) {
        if ((x + y) % 4 === 0) {
          const o = (y * 80 + x) * 4;
          data[o] = 30;
          data[o + 1] = 30;
          data[o + 2] = 30;
        }
      }
    }
    const stats = q.assessPixels(80, 50, data);
    assert.equal(stats.ok, true, JSON.stringify(stats));
  });

  it('understands BGRA byte order used by Electron nativeImage.toBitmap()', () => {
    const black = q.assessPixels(20, 10, fill(20, 10, [0, 0, 0], 'bgra'), { order: 'bgra' });
    assert.equal(black.ok, false);
    const data = fill(20, 10, [21, 32, 43], 'bgra');
    for (let i = 0; i < 40; i++) {
      const o = i * 4;
      data[o] = 255; // B
      data[o + 1] = 255; // G
      data[o + 2] = 255; // R
    }
    const mixed = q.assessPixels(20, 10, data, { order: 'bgra' });
    assert.equal(mixed.ok, true, JSON.stringify(mixed));
  });

  it('treats empty or truncated buffers as unusable', () => {
    assert.equal(q.assessPixels(0, 0, new Uint8Array(0)).ok, false);
    assert.equal(q.assessPixels(10, 10, new Uint8Array(12)).ok, false);
    assert.equal(q.isUsefulThumb(null), false);
  });
});

describe('thumb quality is wired into capture, startup cleanup and the preview', () => {
  it('rejects uninformative frames in the worker and hides them in the list/preview', () => {
    const thumbs = fs.readFileSync(path.join(__dirname, '../src/main/thumbs.js'), 'utf8');
    const main = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8');
    const renderer = fs.readFileSync(path.join(__dirname, '../src/renderer/renderer.js'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
    assert.match(thumbs, /assessPixels/);
    assert.match(thumbs, /uninformative capture/);
    assert.match(thumbs, /backgroundColor:\s*['"]#ffffff['"]/);
    assert.match(thumbs, /invalidateUninformativeThumbs/);
    assert.doesNotMatch(thumbs, /offscreen:\s*true/);
    assert.match(main, /invalidateUninformativeThumbs\(/);
    assert.doesNotMatch(main, /thumbsEnabled:\s*true/);
    assert.match(renderer, /thumbLooksUninformative/);
    assert.match(renderer, /rejectEmptyThumb/);
    assert.match(renderer, /dataset\.thumbRejected/);
    assert.match(html, /thumb-quality\.js/);
  });
});
