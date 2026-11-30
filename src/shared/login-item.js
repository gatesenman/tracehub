'use strict';

/**
 * Decide whether this process may write OS login-item (auto-start) settings.
 * Electron's login item is per application id, not per userData directory.
 * A packaged self-test or --user-data-dir instance that writes openAtLogin=false
 * would clear the installed app's startup entry (observed on Windows in 1.2.11).
 */
function shouldApplyLoginItemSettings({
  isPackaged = false,
  selfTest = false,
  smoke = false,
  isolatedUserData = false,
} = {}) {
  return !!(isPackaged && !selfTest && !smoke && !isolatedUserData);
}

module.exports = { shouldApplyLoginItemSettings };
