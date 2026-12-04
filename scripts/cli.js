#!/usr/bin/env node
// cli.js — 统一入口
// 用法：
//   node scripts/cli.js scaffold <项目名> [--apply]
//   node scripts/cli.js ingest <源> <项目名> [--type raw] [--apply]
//   node scripts/cli.js search [--project X] [--type Y] [--tag Z] [--date D] [--text T]
//   node scripts/cli.js archive <项目名> [--year YYYY] [--apply]
//   node scripts/cli.js rebuild [--hash]

const { execSync } = require('child_process');
const path = require('path');

const cmd = process.argv[2];
const rest = process.argv.slice(3);

if (!cmd) {
  console.log('视频素材盘命令行工具');
  console.log('');
  console.log('用法：node scripts/cli.js <命令> [参数]');
  console.log('');
  console.log('命令：');
  console.log('  scaffold <项目名> [--apply]              建项目骨架（dry-run 默认）');
  console.log('  ingest <源> <项目名> [--type raw] [--apply]  入库并校验+更新索引');
  console.log('  search [--project/--type/--tag/--date/--text]  检索');
  console.log('  archive <项目名> [--year YYYY] [--apply]  归档（复制→校验→删源）');
  console.log('  rebuild [--hash]                          全盘重建索引');
  console.log('');
  console.log('所有写操作默认 dry-run，加 --apply 才真正执行。');
  process.exit(0);
}

const script = path.join(__dirname, cmd + '.js');
try {
  execSync('node "' + script + '" ' + rest.join(' '), { stdio: 'inherit' });
} catch (e) {
  process.exit(e.status || 1);
}
