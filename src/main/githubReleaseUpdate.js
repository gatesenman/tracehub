'use strict';

const RELEASES = 'https://github.com/gatesenman/TRACEHUB/releases';
const RELEASE_API = 'https://api.github.com/repos/gatesenman/TRACEHUB/releases/latest';
const COPYRIGHT = 'Copyright © 2026 gaosichun540（ken · https://x.com/gaosichun540）';
const VERSION = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/i;

async function checkForUpdate({
  currentVersion,
  platform = process.platform,
  arch = process.arch,
  portable = false,
  fetchImpl = fetch,
}) {
  const res = await fetchImpl(RELEASE_API, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'TraceHub-update-check',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const message = res.status === 404
      ? '尚未发布 GitHub Release'
      : `检查更新失败（HTTP ${res.status}）`;
    return { ok: false, available: false, message };
  }

  const data = await res.json();
  const tag = data?.tag_name;
  const latest = typeof tag === 'string' && tag.match(VERSION);
  const current = String(currentVersion).match(VERSION);
  if (!latest || !current || data.draft || data.prerelease) {
    return { ok: false, available: false, message: '无法识别版本号或获取正式发行版。' };
  }
  const index = [1, 2, 3].find((i) => latest[i] !== current[i]);
  const available = index !== undefined && BigInt(latest[index]) > BigInt(current[index]);
  if (!available) {
    return { ok: true, available: false, message: `当前没有可用更新（${currentVersion}）` };
  }

  const version = latest.slice(1).join('.');
  const expectedName = `TraceHub-${version}-${portable ? 'portable' : 'setup'}.exe`;
  const hasPackage = platform === 'win32' && arch === 'x64' && Array.isArray(data.assets)
    && data.assets.some((asset) => asset?.name === expectedName && asset.state === 'uploaded');
  return {
    ok: true,
    available: true,
    releaseUrl: `${RELEASES}/tag/${tag}`,
    assetName: hasPackage ? expectedName : null,
    downloadUrl: hasPackage ? `${RELEASES}/download/${tag}/${expectedName}` : null,
    message: `发现新版本 ${version}（当前 ${currentVersion}）`,
  };
}

module.exports = { checkForUpdate, COPYRIGHT };
