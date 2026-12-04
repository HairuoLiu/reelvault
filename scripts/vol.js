// vol.js — 跨平台卷定位模块（Node 零依赖）
// 按卷标 "WORK" 定位素材盘：
//   Windows: E:\ 或任意盘符，卷标为 WORK
//   macOS:   /Volumes/WORK
// 供所有脚本 require 复用。

const os = require('os');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const VOLUME_LABEL = 'WORK';

// 探测卷根路径
function detectVolume() {
  const platform = os.platform();

  if (platform === 'win32') {
    return detectWindows();
  } else if (platform === 'darwin') {
    return detectMac();
  }
  throw new Error('不支持的操作系统：' + platform);
}

function detectWindows() {
  // 遍历 A-Z 盘符，找卷标为 WORK 的
  let label = '';
  try {
    // fsutil 或 wmic；用 PowerShell 更可靠
    label = execSync(
      'powershell -NoProfile -Command "(Get-Volume -FileSystemLabel WORK -ErrorAction SilentlyContinue).DriveLetter"',
      { encoding: 'utf8' }
    ).trim();
  } catch (e) {
    label = '';
  }
  if (label) {
    const root = label + ':\\';
    if (fs.existsSync(root)) return root;
  }
  throw new Error('未找到卷标为 WORK 的磁盘（Windows）。请确认外置盘已连接并挂载为 WORK。');
}

function detectMac() {
  const root = '/Volumes/' + VOLUME_LABEL;
  if (fs.existsSync(root)) return root;
  throw new Error('未找到 /Volumes/WORK（macOS）。请确认外置盘已挂载。');
}

// 把相对路径拼到卷根
function volPath(rel) {
  return path.join(detectVolume(), rel);
}

// 相对卷根的路径（去掉盘符/挂载前缀），统一用 / 分隔
function relPath(absPath) {
  const root = detectVolume();
  let rel = absPath;
  if (absPath.toLowerCase().startsWith(root.toLowerCase())) {
    rel = absPath.slice(root.length);
  }
  return rel.split(path.sep).join('/').replace(/^\/+/, '');
}

module.exports = { detectVolume, volPath, relPath, VOLUME_LABEL };
