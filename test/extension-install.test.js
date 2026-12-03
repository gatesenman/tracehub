'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const install = require('../src/shared/extension-install');

describe('honest guided extension install', () => {
  it('rejects auto-install via local CRX, registry, forcelist, CDP or --load-extension', () => {
    const policy = install.autoInstallPolicy();
    assert.equal(policy.supportedPath, 'guided-unpacked');
    assert.equal(policy.chromeExternalLocalCrx, false);
    assert.equal(policy.webStoreListed, false);
    assert.equal(policy.enterpriseForcelistForbidden, true);
    assert.equal(policy.loadExtensionFlagForbidden, true);
    assert.equal(policy.cdpForbidden, true);
    assert.equal(policy.preferencesTamperForbidden, true);
    assert.match(policy.reason, /不能指向本地 CRX/);
    assert.match(policy.reason, /不能把注册表写成「已自动装好」/);
    const msg = install.oneClickSuccessMessage('D:\\\\ext');
    assert.match(msg, /这还不是自动装好/);
    assert.doesNotMatch(msg, /已经自动安装|已自动装好|无需确认/);
    const steps = install.guidedInstallSteps();
    assert.equal(steps.length, 3);
    assert.ok(steps.some((s) => /加载已解压的扩展程序/.test(s)));
    assert.ok(steps.some((s) => /不会替你静默安装/.test(s)));
    assert.ok(steps.some((s) => /复制配对令牌/.test(s)));
  });

  it('stages a sideload copy into a writable directory without claiming install success', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'th-sideload-'));
    const src = path.join(__dirname, '../extension');
    const dest = path.join(root, 'sideload-extension');
    const r = install.stageExtensionForSideload(src, dest, fs, path);
    assert.equal(r.ok, true, r && r.error);
    assert.ok(fs.existsSync(path.join(dest, 'manifest.json')));
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('NSIS script never writes Chrome/Edge extension registry or Forcelist keys', () => {
    const nsh = fs.readFileSync(path.join(__dirname, '../build/installer.nsh'), 'utf8');
    assert.match(nsh, /不写入 HKCU\/HKLM 下 Google\\Chrome\\Extensions/);
    assert.match(nsh, /也不使用 ExtensionInstallForcelist/);
    assert.doesNotMatch(nsh, /WriteReg(Str|ExpandStr|DWORD).*ExtensionInstallForcelist/i);
    assert.doesNotMatch(nsh, /WriteReg(Str|ExpandStr|DWORD).*\\\\Extensions\\\\/i);
    assert.doesNotMatch(nsh, /--load-extension/);
    assert.match(nsh, /不能通过注册表或企业策略替你静默装进浏览器/);
    assert.match(nsh, /加载已解压的扩展程序/);
  });
});
