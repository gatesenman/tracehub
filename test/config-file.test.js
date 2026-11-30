'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Config, parseConfigText, stripBom } = require('../src/main/config');

describe('config file parse and fail-closed save', () => {
  it('strips a UTF-8 BOM so Windows-edited config.json still loads', () => {
    const raw = '\uFEFF{\n  "autoLaunch": true,\n  "onboardingCompleted": true\n}';
    const parsed = parseConfigText(raw);
    assert.equal(parsed.autoLaunch, true);
    assert.equal(parsed.onboardingCompleted, true);
    assert.equal(stripBom('\uFEFFhello'), 'hello');
  });

  it('loads a BOM-prefixed file and does not rewrite it as defaults', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracehub-cfg-'));
    const file = path.join(dir, 'config.json');
    const body = '\uFEFF' + JSON.stringify({
      autoLaunch: true,
      onboardingCompleted: true,
      bridgeToken: 'token-keep',
      ai: { apiKey: 'sk-test' },
    }, null, 2);
    fs.writeFileSync(file, body);
    const cfg = new Config(file);
    assert.equal(cfg.getLoadError(), '');
    assert.equal(cfg.get().autoLaunch, true);
    assert.equal(cfg.get().onboardingCompleted, true);
    assert.equal(cfg.get().ai.apiKey, 'sk-test');
    const saved = fs.readFileSync(file, 'utf8');
    assert.match(saved, /token-keep/);
    assert.doesNotMatch(saved, /"autoLaunch": false/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('keeps a corrupt file and will not overwrite it with defaults when ensuring a token', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracehub-cfg-'));
    const file = path.join(dir, 'config.json');
    const original = '{ "autoLaunch": true, "onboardingCompleted": true, "ai": { "apiKey": "sk-keep" }'; // truncated
    fs.writeFileSync(file, original);
    const cfg = new Config(file);
    assert.ok(cfg.getLoadError());
    assert.match(cfg.getLoadError(), /不会用默认值覆盖/);
    assert.equal(cfg.get().autoLaunch, false); // in-memory defaults only
    cfg.update({ autoLaunch: true, onboardingCompleted: true });
    const now = fs.readFileSync(file, 'utf8');
    assert.equal(now, original);
    assert.equal(fs.existsSync(file + '.corrupt'), true);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
