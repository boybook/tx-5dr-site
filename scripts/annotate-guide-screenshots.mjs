import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(repoRoot, 'docs/public/guide/screenshots/original');
const outputDir = path.join(repoRoot, 'docs/public/guide/screenshots/annotated');

const screenshots = [
  {
    source: 'operator-create.png',
    output: 'operator-create.png',
    width: 2624,
    height: 1824,
    focus: [
      {
        x: 885, y: 745, width: 850, height: 215,
        label: ['填写呼号和网格坐标'],
        labelX: 885, labelY: 548, labelWidth: 470,
      },
    ],
  },
  {
    source: 'profile-radio.png',
    output: 'profile-radio.png',
    width: 2304,
    height: 1480,
    focus: [
      {
        x: 588, y: 562, width: 1575, height: 452,
        label: ['选择电台连接方式'],
        labelX: 588, labelY: 432, labelWidth: 420,
      },
      {
        x: 588, y: 1062, width: 1575, height: 126,
        label: ['选择机型和串口'],
        labelX: 1180, labelY: 1212, labelWidth: 390,
      },
    ],
  },
  {
    source: 'profile-audio.png',
    output: 'profile-audio.png',
    width: 2304,
    height: 1480,
    focus: [
      {
        x: 585, y: 660, width: 782, height: 188,
        label: ['RX：选择音频输入设备'],
        labelX: 585, labelY: 872, labelWidth: 500,
      },
      {
        x: 1385, y: 660, width: 782, height: 188,
        label: ['TX：选择音频输出设备'],
        labelX: 1660, labelY: 872, labelWidth: 500,
      },
      {
        x: 562, y: 1098, width: 1632, height: 118,
        label: ['保存前测试连接与 PTT'],
        labelX: 1290, labelY: 1123, labelWidth: 560,
      },
    ],
  },
  {
    source: 'radio-controls.png',
    output: 'radio-controls.png',
    width: 1576,
    height: 1496,
    focus: [
      {
        x: 60, y: 205, width: 722, height: 1212,
        label: ['天馈与射频控制'],
        labelX: 260, labelY: 118, labelWidth: 380,
      },
      {
        x: 795, y: 205, width: 722, height: 1212,
        label: ['模式、Split 与频率控制'],
        labelX: 860, labelY: 118, labelWidth: 500,
      },
    ],
  },
  {
    source: 'automation.png',
    output: 'automation.png',
    width: 584,
    height: 1180,
    compact: true,
    focus: [
      {
        x: 38, y: 190, width: 506, height: 452,
        label: ['标准通联自动选项'],
        labelX: 38, labelY: 126, labelWidth: 350,
      },
      {
        x: 38, y: 660, width: 506, height: 382,
        label: ['守候与自动起呼'],
        labelX: 38, labelY: 1058, labelWidth: 320,
      },
    ],
  },
  {
    source: 'remote-access.png',
    output: 'remote-access.png',
    width: 1712,
    height: 936,
    focus: [
      {
        x: 52, y: 270, width: 1045, height: 196,
        label: ['选择局域网共享', '或正式开放部署'],
        labelX: 1150, labelY: 280, labelWidth: 440,
      },
      {
        x: 28, y: 600, width: 1627, height: 120,
        label: ['未登录用户是否可以只读查看'],
        labelX: 880, labelY: 516, labelWidth: 640,
      },
      {
        x: 50, y: 750, width: 1197, height: 72,
        label: ['复制浏览器访问地址'],
        labelX: 1262, labelY: 752, labelWidth: 420,
      },
    ],
  },
  {
    source: 'plugin-marketplace.png',
    output: 'plugin-marketplace.png',
    width: 2304,
    height: 1480,
    focus: [
      {
        x: 512, y: 22, width: 542, height: 1436,
        label: ['搜索并选择插件'],
        labelX: 575, labelY: 1240, labelWidth: 400,
      },
      {
        x: 1086, y: 24, width: 1102, height: 482,
        label: ['检查版本、来源与权限'],
        labelX: 1300, labelY: 536, labelWidth: 540,
      },
    ],
  },
  {
    source: 'clock-calibration.png',
    output: 'clock-calibration.png',
    width: 700,
    height: 620,
    compact: true,
    focus: [
      {
        x: 40, y: 88, width: 636, height: 504,
        label: ['测量并应用时钟偏移'],
        labelX: 30, labelY: 14, labelWidth: 400,
      },
    ],
  },
];

function escapeXml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function labelMarkup(item, index, compact) {
  const fontSize = compact ? 25 : 32;
  const lineHeight = compact ? 31 : 40;
  const padding = compact ? 14 : 18;
  const badgeSize = compact ? 34 : 42;
  const labelHeight = Math.max(
    compact ? 58 : 68,
    item.label.length * lineHeight + padding * 2,
  );
  const badgeX = item.labelX + padding + badgeSize / 2;
  const badgeY = item.labelY + labelHeight / 2;
  const textX = item.labelX + padding * 2 + badgeSize;
  const firstTextY = item.labelY + padding + fontSize;
  const text = item.label.map((line, lineIndex) => (
    `<tspan x="${textX}" y="${firstTextY + lineIndex * lineHeight}">${escapeXml(line)}</tspan>`
  )).join('');

  return `
    <g>
      <rect x="${item.labelX}" y="${item.labelY}" width="${item.labelWidth}" height="${labelHeight}"
        rx="${compact ? 16 : 20}" fill="#0f172a" fill-opacity="0.94" stroke="#60a5fa" stroke-width="2"/>
      <circle cx="${badgeX}" cy="${badgeY}" r="${badgeSize / 2}" fill="#3b82f6"/>
      <text x="${badgeX}" y="${badgeY + fontSize * 0.34}" text-anchor="middle"
        font-family="PingFang SC, Noto Sans CJK SC, sans-serif" font-size="${fontSize}" font-weight="700" fill="#ffffff">${index + 1}</text>
      <text font-family="PingFang SC, Noto Sans CJK SC, sans-serif" font-size="${fontSize}"
        font-weight="600" fill="#ffffff">${text}</text>
    </g>`;
}

function renderScreenshot(spec) {
  const sourcePath = path.join(sourceDir, spec.source);
  const outputPath = path.join(outputDir, spec.output);
  const imageData = fs.readFileSync(sourcePath).toString('base64');
  const radius = spec.compact ? 12 : 20;
  const strokeWidth = spec.compact ? 3 : 4;
  const holes = spec.focus.map((item) => (
    `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" rx="${radius}" fill="#000000"/>`
  )).join('');
  const outlines = spec.focus.map((item) => (
    `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" rx="${radius}"
      fill="none" stroke="#60a5fa" stroke-width="${strokeWidth}"/>`
  )).join('');
  const labels = spec.focus.map((item, index) => labelMarkup(item, index, spec.compact)).join('');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}">
  <defs>
    <mask id="focus-mask">
      <rect width="100%" height="100%" fill="#ffffff"/>
      ${holes}
    </mask>
  </defs>
  <image width="${spec.width}" height="${spec.height}" href="data:image/png;base64,${imageData}"/>
  <rect width="100%" height="100%" fill="#000000" fill-opacity="0.42" mask="url(#focus-mask)"/>
  ${outlines}
  ${labels}
</svg>`;

  const rendered = spawnSync('rsvg-convert', ['--format', 'png', '--output', outputPath], {
    input: Buffer.from(svg),
    maxBuffer: 64 * 1024 * 1024,
  });
  if (rendered.status !== 0) {
    throw new Error(`Failed to render ${spec.output}: ${rendered.stderr?.toString() || 'unknown error'}`);
  }

  const optimizedPath = `${outputPath}.optimized.png`;
  const optimized = spawnSync('magick', [
    outputPath,
    '-strip',
    '-define', 'png:compression-level=9',
    optimizedPath,
  ], { encoding: 'utf8' });
  if (optimized.status !== 0) {
    throw new Error(`Failed to optimize ${spec.output}: ${optimized.stderr || 'unknown error'}`);
  }
  fs.renameSync(optimizedPath, outputPath);
}

fs.mkdirSync(outputDir, { recursive: true });
for (const screenshot of screenshots) {
  renderScreenshot(screenshot);
}

console.log(`Generated ${screenshots.length} annotated guide screenshots in ${path.relative(repoRoot, outputDir)}`);
