'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function stripBom(text) {
  return String(text || '').replace(/^\uFEFF/, '');
}

function parseConfigText(text) {
  const parsed = JSON.parse(stripBom(text));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('配置不是对象');
    err.code = 'CONFIG_NOT_OBJECT';
    throw err;
  }
  return parsed;
}

// Small JSON config store for AI settings and preferences.
class Config {
  constructor(filePath) {
    this.filePath = filePath;
    this.loadError = '';
    this._loadFailed = false;
    this.data = {
      ai: { provider: 'openai', apiKey: '', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
      reader: { enabled: false, jinaKey: '' },
      syncIntervalMs: 5000,
      blacklist: [],
      weeklyNotify: true,
      autoLaunch: false, // start with the OS
      startMinimized: false, // start hidden in the tray
      closeToTray: true, // closing the window hides to tray instead of quitting
      minimizeToTray: false, // minimize button hides to tray instead of taskbar
      privacyPauses: [], // [{from, to}] — visits inside these windows are never recorded
      thumbsEnabled: false,
      workspaceEnabled: false,
      contentFetchEnabled: false,
      onboardingCompleted: false,
      liveTabPermissionPrompted: false, // first-launch prompt to enable live-tab extension pairing
      enabledProfiles: null, // null = not chosen yet; [] = none; [{browserId, profile}]
      bridgeEnabled: true,
      bridgePort: 17862,
      bridgeToken: '',
    };
    this.load();
    this._ensureBridgeToken();
  }

  _ensureBridgeToken() {
    if (!this.data.bridgeToken) {
      this.data.bridgeToken = crypto.randomBytes(24).toString('base64url');
      if (this._loadFailed) return;
      try { this.save(); } catch (e) { /* first boot, dir may not exist yet; save() mkdir */ }
    }
  }

  clearSecrets() {
    if (this.data.ai) this.data.ai.apiKey = '';
    if (this.data.reader) this.data.reader.jinaKey = '';
    this.save();
    return this.data;
  }

  load() {
    this.loadError = '';
    this._loadFailed = false;
    if (!fs.existsSync(this.filePath)) return { ok: true, missing: true };
    let rawText;
    try {
      rawText = fs.readFileSync(this.filePath, 'utf8');
    } catch (e) {
      this._loadFailed = true;
      this.loadError = '无法读取配置文件，已保留原文件，不会用默认值覆盖。';
      return { ok: false, error: this.loadError };
    }
    try {
      const raw = parseConfigText(rawText);
      this.data = {
        ...this.data,
        ...raw,
        ai: { ...this.data.ai, ...(raw.ai || {}) },
        reader: { ...this.data.reader, ...(raw.reader || {}) },
      };
      return { ok: true };
    } catch (e) {
      this._loadFailed = true;
      this.loadError = '配置文件无法解析，已保留原文件，不会用默认值覆盖。请检查 config.json 是否损坏。';
      try {
        const bak = this.filePath + '.corrupt';
        if (!fs.existsSync(bak)) fs.copyFileSync(this.filePath, bak);
      } catch (e2) { /* keep going; never overwrite the original */ }
      return { ok: false, error: this.loadError };
    }
  }

  save() {
    if (this._loadFailed) return this.data;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    return this.data;
  }

  get() {
    return this.data;
  }

  getLoadError() {
    return this._loadFailed ? (this.loadError || '配置文件无法解析') : '';
  }

  update(patch) {
    if (this._loadFailed) return this.data;
    if (patch.ai) this.data.ai = { ...this.data.ai, ...patch.ai };
    if (patch.reader) this.data.reader = { ...this.data.reader, ...patch.reader };
    for (const k of Object.keys(patch)) {
      if (k !== 'ai' && k !== 'reader') this.data[k] = patch[k];
    }
    this.save();
    return this.data;
  }
}

module.exports = { Config, parseConfigText, stripBom };
