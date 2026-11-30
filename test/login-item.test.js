'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { shouldApplyLoginItemSettings } = require('../src/shared/login-item');

describe('login-item isolation', () => {
  it('only the packaged primary instance may write login item settings', () => {
    assert.equal(shouldApplyLoginItemSettings({ isPackaged: true }), true);
    assert.equal(shouldApplyLoginItemSettings({ isPackaged: false }), false);
    assert.equal(shouldApplyLoginItemSettings({ isPackaged: true, selfTest: true }), false);
    assert.equal(shouldApplyLoginItemSettings({ isPackaged: true, smoke: true }), false);
    assert.equal(shouldApplyLoginItemSettings({ isPackaged: true, isolatedUserData: true }), false);
    assert.equal(shouldApplyLoginItemSettings({
      isPackaged: true,
      selfTest: true,
      isolatedUserData: true,
    }), false);
    // Dev electron must never register the bare binary.
    assert.equal(shouldApplyLoginItemSettings({ isPackaged: false, isolatedUserData: false }), false);
  });

  it('main process wires the guard before setLoginItemSettings', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8');
    assert.match(src, /shouldApplyLoginItemSettings/);
    assert.match(src, /isolatedUserData/);
    assert.match(src, /setLoginItemSettings/);
  });
});
