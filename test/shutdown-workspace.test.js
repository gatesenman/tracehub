'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '../src/renderer/renderer.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/renderer/styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
const bg = fs.readFileSync(path.join(__dirname, '../extension/background.js'), 'utf8');

function functionSource(src, name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('missing function ' + name);
  let i = src.indexOf('{', start);
  let depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error('unclosed function ' + name);
}

describe('simplified 页签快照 / 关机前整理 first screen', () => {
  it('puts short shutdown actions and one primary button on the first screen, with setup folded away', () => {
    const intro = functionSource(js, 'snapIntro');
    const more = functionSource(js, 'appendSnapMoreOptions');
    assert.match(intro, /保存当前打开的页签/);
    assert.match(intro, /整理最近的浏览记录/);
    assert.match(intro, /确认后关闭浏览器（能关再关）/);
    assert.match(intro, /startEndOfDayFlow/);
    assert.match(intro, /copy\.primary/);
    assert.match(js, /关闭浏览器并记录/);
    const hero = functionSource(js, 'snapHeroCopy');
    assert.match(hero, /关闭浏览器并记录/);
    assert.match(intro, /emptyWorkspaceButton|保存当前打开的页签/);
    assert.match(intro, /appendSnapMoreOptions/);
    assert.match(intro, /snap-hero/);
    assert.doesNotMatch(intro, /127\.0\.0\.1/);
    assert.doesNotMatch(intro, /17864/);
    assert.doesNotMatch(intro, /配对令牌/);
    assert.doesNotMatch(intro, /加载已解压/);
    assert.doesNotMatch(intro, /不装扩展时可以使用/);
    assert.doesNotMatch(intro, /仍需要扩展才能使用/);
    assert.doesNotMatch(intro, /从会话文件读取页签（无需扩展）/);

    assert.match(more, /更多选项 \/ 装扩展/);
    assert.match(more, /打开扩展目录/);
    assert.match(more, /打开 Chrome 扩展页/);
    assert.match(more, /打开 Edge 扩展页/);
    assert.match(more, /复制配对令牌/);
    assert.match(more, /导入 JSON 快照/);
    assert.match(css, /\.snap-more/);
    assert.match(css, /\.snap-hero/);
  });

  it('empty state is one sentence plus the primary button, not a second copy of the manual', () => {
    const show = functionSource(js, 'showSnapshots');
    assert.match(show, /snapIntro\(bridgeDesc, \{ empty: !snapState\.list\.length \}\)/);
    assert.doesNotMatch(show, /emptyState\(/);
    assert.doesNotMatch(show, /从会话文件读取/);
    const intro = functionSource(js, 'snapIntro');
    assert.match(intro, /emptyWorkspaceHint/);
  });

  it('existing snapshots open a scannable inspect view instead of the install tutorial', () => {
    const detail = functionSource(js, 'openSnapshotDetail');
    assert.match(detail, /compact:\s*true/);
    assert.match(detail, /renderSnapshotInspect/);
    assert.match(js, /function renderSnapshotInspect/);
    assert.match(js, /只恢复这一窗口/);
    assert.match(js, /windowIndex: ctx\.windowIndex/);
    assert.match(js, /beginRestore\(s, group, skipDuplicates = false, offset = 0, windowIndex\)/);
    assert.match(html, /id="snapLibrarySearch"/);
    assert.match(js, /runSnapLibrarySearch/);
  });

  it('does not claim form protection, auto-install, or process kill', () => {
    assert.doesNotMatch(js, /会保护未保存的表单|已自动装好|已经自动安装/);
    assert.doesNotMatch(js, /taskkill/i);
    assert.match(js, /startGuidedExtensionInstall/);
    assert.match(js, /cfgPrepareExt/);
    assert.match(js, /liveTabPermPrepare/);
  });
});

describe('extension capture command', () => {
  it('handles a capture pending command by pushing a live snapshot', () => {
    assert.match(bg, /async function handleCaptureCommand/);
    assert.match(bg, /cmd\.type === 'capture' \|\| cmd\.type === 'save'/);
    assert.match(bg, /handleCaptureCommand\(cmd\)/);
  });
});
