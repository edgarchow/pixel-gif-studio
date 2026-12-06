# PIXEL GIF Studio V0.1 实机测试报告

- **测试日期**：2026-12-06
- **运行环境**：Windows · Node.js `v26.10.0` · npm `11.19.1` · Vite `6.4.6` · TypeScript `5.9.3`
- **浏览器测试地址**：`http://127.0.0.1:5173/`（桌面视口 `1440×900`）

---

## 一、自动化单元测试与二进制结构校验

执行命令：`node --test tests/verify-core.mjs`（实测 **7/7 全部通过**，总耗时 `164.5ms`）

| 测试项 | 校验重点 | 实测结果 |
| :--- | :--- | :--- |
| Sprite Sheet Grid 计算 | 行优先/列优先顺序、外边距、间距、非法参数拦截 | PASS (`1.96ms`) |
| Canvas FitMode 映射 | `contain` / `center` 等比缩放与居中坐标精度 | PASS (`0.19ms`) |
| 透明索引隔离（像素艺术） | 纯黑不透明像素 `[0,0,0,255]` 绝不与透明索引 `0` 混淆，255 色以内无损精确调色板 | PASS (`0.35ms`) |
| 复杂渐变量化回退（>256 色） | PnnQuant 量化路径下仍严格保留透明索引 `0` 与不透明区隔离 | PASS (`12.50ms`) |
| GIF89a 二进制逐字节解析 | 校验 `GIF89a` 文件头、逻辑画布 `16×16`、`NETSCAPE2.0` 循环扩展、每帧 `Disposal = 2`（防重影）、`transparentFlag = true`、`transparentIndex = 0`、混合帧时长 `80/120/200ms` 与 `0x3B` 结束符 | PASS (`1.29ms`) |
| 帧率与浏览器安全步进 | 统一 FPS (`10/12 FPS` → `100/80ms`) 与逐帧时长 (`135ms` → `140ms`) 的 10ms 厘秒对齐与 `>= 20ms` 下限保护 | PASS (`0.15ms`) |
| PNG ZIP 打包往返校验 | `fflate` 生成 `PK\x03\x04` 标准 ZIP，解压核对 `frame_001.png`、`frame_002.png` 与 `manifest.json` 字节一致性 | PASS (`1.49ms`) |

---

## 二、TypeScript 与生产构建校验

执行命令：`npm.cmd run build`（`tsc --noEmit && vite build`）

- 严格模式类型检查（`strict: true`）：**0 errors**
- 生产构建输出（`dist/`）：**PASS**（构建耗时 `2.09s`）
- 依赖安全审计（`npm.cmd install`）：**0 vulnerabilities**

---

## 三、真实浏览器端到端（E2E）功能测试

| 测试阶段 | 操作路径 | 实测结果 |
| :--- | :--- | :--- |
| 1. 初始工作台 | 打开 `http://127.0.0.1:5173/`，检查四区布局、品牌配色、空状态操作与 `public/assets/pixel-cat/` 预留提示 | PASS，HTTP 200，0 控制台报错 |
| 2. 多图 PNG 导入 | 通过真实文件选择器上传 `test_frame_01.png`、`test_frame_02.png`（32×32 透明 PNG） | PASS，时间轴生成 `#01`/`#02`，画布自动匹配为 `32×32` |
| 3. Sprite Sheet 切割 | 打开切割器弹窗，加载 `256×128` 4×2 透明测试精灵图，确认橙红切割网格、单帧 `64×64px · 共 8 格` 并确认导入 | PASS，成功切割替换导入 8 帧，画布更新为 `64×64` |
| 4. 时间轴与帧率控制 | 测试播放/暂停、复制帧（8→9）、删除帧（9→8）、切换逐帧时长（第 1 帧改为 `200ms`）、切回全局 `12 FPS`（每帧 `80ms`，总时长 `0.64s`） | PASS（详见下方发现与修复记录） |
| 5. 逐帧 PNG ZIP 导出 | 点击「导出逐帧 PNG ZIP」 | PASS，下载 `pixel-cat-anim_frames.zip`（`7421` 字节 / `7.2 KB`，`64×64 · 8 帧`） |
| 6. Sprite Sheet 导出 | 点击「导出 Sprite Sheet」 | PASS，下载 `pixel-cat-anim_sheet_4x2.png`（`3332` 字节 / `3.3 KB`，`256×128 · 8 帧`） |
| 7. GIF 导出与实机回放 | 点击「导出 GIF 动图」，检查导出回执与右侧面板原生 `<img>` 加载生成的 `.gif` Blob URL | PASS，下载 `pixel-cat-anim.gif`（`2812` 字节 / `2.7 KB`，`64×64 · 8 帧`），预览回放图在棋盘格透明底纹上清晰可见且无重影 |

---

## 四、测试中发现的真实问题与修复记录

1. **构建阶段：`lucide-react` 图标导出名不匹配**
   - 现象：`LeftToolbar.tsx` 初始引入 `Checkerboard`，`tsc` 报错 `TS2305`。
   - 修复：替换为 `lucide-react` 实存图标 `Contrast`，构建通过。
2. **测试阶段：`gifenc` 在 Node ESM 下的 CJS 命名导出兼容**
   - 现象：Vite（浏览器 ESM）正常，但 Node 原生测试直接导入命名导出报 `ERR_MODULE_NOT_FOUND` / CJS 语法错误。
   - 修复：在 `src/utils/exporters.ts` 中改为命名空间兼容封装（同时兼容 Vite ESM 与 Node CJS），7/7 测试全部通过。
3. **E2E 实测：`App.tsx` 播放循环因依赖项包含 `safeIndex` 导致每帧重入**
   - 现象：浏览器 E2E 首轮测试时，播放循环在 `useEffect` 依赖中包含 `safeIndex`，会造成每帧重建 `requestAnimationFrame` 与暂停帧抖动。
   - 修复：改用 `currentIndexRef` 驱动连续无重入 `requestAnimationFrame` 循环；同步收紧右侧属性面板垂直间距，使主操作按钮「导出 GIF 动图」在 `1440×900` 视口无需滚动即可直接可见。
   - 回归验证：重新在 `http://127.0.0.1:5173/` 加载 8 帧样例播放并暂停，确认停留在暂停帧 `#08`（不再重置为 `#01`），重新导出 `pixel-cat-anim.gif`（`2812` 字节）成功，控制台 **0 报错**。

---

## 五、实机运行截图

- 初始工作台：[01-initial-workbench.png](./docs/screenshots/01-initial-workbench.png)
- Sprite Sheet 切割弹窗：[02-sprite-sheet-slicer.png](./docs/screenshots/02-sprite-sheet-slicer.png)
- 活跃编辑与导出核验：[03-active-editor-gif-export.png](./docs/screenshots/03-active-editor-gif-export.png)
