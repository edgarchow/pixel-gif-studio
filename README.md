# PIXEL GIF Studio (V0.1)

**A free, 100% browser-local GIF & Sprite Sheet animation studio by PIXEL CAT LAB.**

No login. No cloud uploads. No paid AI APIs. Built for pixel artists, indie game developers, and AI creators who just want clean sprite slicing, accurate frame timing, and ghosting-free transparent GIF exports.

[中文说明](#中文说明) · [Live Demo](https://edgarchow.github.io/pixel-gif-studio/) · [Third-Party Licenses](./THIRD_PARTY_LICENSES.md) · [Test Report](./TEST_REPORT.md)

---

## Screenshots

| Workbench | Visual Sprite Sheet Slicer | Live Preview & Verified GIF Export |
| :---: | :---: | :---: |
| ![Initial Workbench](./docs/screenshots/01-initial-workbench.png) | ![Sprite Sheet Slicer](./docs/screenshots/02-sprite-sheet-slicer.png) | ![Active Editor & Export](./docs/screenshots/03-active-editor-gif-export.png) |

---

## Key Features (V0.1)

- **Multi-Format Local Import**: Drag-and-drop or batch import `PNG`, `JPG`, and `WebP` files with natural filename sorting.
- **Visual Sprite Sheet Slicer**: Slice sprite sheets by rows, columns, margins, spacing, and scan order (row-major / col-major), with live cut-grid overlay and automatic empty-frame skipping.
- **Timeline & Drift-Free Playback**: Drag-to-reorder frames, step prev/next (`←`/`→`), duplicate, delete, reverse order, toggle loop, set global FPS (`1–30`), or customize per-frame durations (`ms`, 10ms GIF centisecond aligned).
- **Zero-Ghosting Transparent GIF Export**: Powered by `gifenc` (MIT). Strictly isolates transparent index `0` so dark outlines never turn transparent, uses lossless exact palettes for pixel art (`<= 255` colors), writes `Disposal = 2` (Restore to Background) to eliminate ghosting, and renders the generated `.gif` blob live inside the inspector for instant verification.
- **PNG Sequence ZIP & Sprite Sheet Export**: Export frame-by-frame lossless PNGs + `manifest.json` bundled with `fflate` (MIT), or pack frames back into a clean transparent/solid Sprite Sheet `.png`.
- **Retro CRT Editor UI**: Near-black, warm gray, vermilion orange-red, and cream white interface with toggleable preview-only CRT scanlines, pixel grid, onion skin, and backdrop switchers.

---

## Quick Start

Requires Node.js `>= 20`.

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Build static production bundle (dist/)
npm run build

# Preview production build
npm run preview
```

> Windows PowerShell note: if script execution policy blocks `npm`, run `npm.cmd` instead.

### Keyboard Shortcuts

- `Space` — Play / Pause animation
- `←` / `→` — Previous / Next frame

---

## Deployment

This repository includes a ready-to-use GitHub Actions workflow (`.github/workflows/deploy.yml`) and `base: './'` in `vite.config.ts`.

1. Push this repository to GitHub on the `main` branch.
2. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Your live site deploys automatically on every push.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Cloudflare Pages, Vercel, and Netlify instructions.

---

## License & Brand Notice

- **Source code**: Released under the [MIT License](./LICENSE).
- **PIXEL CAT character & brand assets**: All Rights Reserved (not covered by MIT). Official character assets are reserved under `public/assets/pixel-cat/`.

---

## 中文说明

**PIXEL GIF Studio V0.1** 是 **PIXEL CAT LAB** 推出的免费纯本地网页动画编辑器，所有图片处理、精灵图切割、GIF 编码与 ZIP 打包均在浏览器本地完成，无需登录或上传云端。

### 核心能力
- 支持 `PNG` / `JPG` / `WebP` 多图拖拽导入，以及 **Sprite Sheet 按行列可视化切割**（支持边距、间距、行/列优先与自动跳过透明空帧）。
- 时间轴支持拖拽排序、复制、删除、倒序、循环预览、统一 FPS（1–30）与逐帧自定义持续时间（`ms`）。
- 导出 **透明防重影 GIF**（默认 `Disposal = 2`、透明索引隔离、255 色内无损调色板）、**逐帧 PNG ZIP（含 `manifest.json`）** 以及 **合并 Sprite Sheet PNG**。
- 界面融合复古 CRT 与现代专业编辑器风格，预览 CRT 扫描线与洋葱皮仅作辅助显示，绝不污染导出文件。

### 相关文档
- 开源依赖及许可证清单：[THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md)
- 实机测试报告：[TEST_REPORT.md](./TEST_REPORT.md)
- 静态部署指南：[DEPLOYMENT.md](./DEPLOYMENT.md)
