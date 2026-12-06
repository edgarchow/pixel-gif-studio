# 开源依赖及许可证清单 (Third-Party Licenses)

以下信息均对照 `node_modules/*/package.json` 实际安装版本核实（2026-12-06）。所有生产与开发依赖均采用商业与开源友好的宽松许可证（MIT / ISC / Apache-2.0），无 GPL 传染性风险。

## 生产依赖 (dependencies)

| 包名 | 实装版本 | 许可证 | 用途说明 | 项目主页 |
| :--- | :--- | :--- | :--- | :--- |
| `react` | `19.3.1` | MIT | UI 组件框架 | https://react.dev/ |
| `react-dom` | `19.3.1` | MIT | React 浏览器 DOM 渲染器 | https://react.dev/ |
| `gifenc` | `1.0.3` | MIT | 纯 JS 高性能 GIF89a 编码与调色板量化 | https://github.com/mattdesl/gifenc |
| `fflate` | `0.8.3` | MIT | 轻量级本地 ZIP 打包（PNG 序列导出） | https://101arrowz.github.io/fflate |
| `lucide-react` | `0.511.0` | ISC | 编辑器界面矢量图标库 | https://lucide.dev |

## 开发依赖 (devDependencies)

| 包名 | 实装版本 | 许可证 | 用途说明 | 项目主页 |
| :--- | :--- | :--- | :--- | :--- |
| `vite` | `6.4.6` | MIT | 前端构建与本地开发服务器 | https://vite.dev |
| `@vitejs/plugin-react` | `4.7.0` | MIT | Vite React Fast Refresh 插件 | https://github.com/vitejs/vite-plugin-react |
| `typescript` | `5.9.3` | Apache-2.0 | 静态类型检查 | https://www.typescriptlang.org/ |
| `@types/react` | `19.3.3` | MIT | React TypeScript 类型声明 | https://github.com/DefinitelyTyped/DefinitelyTyped |
| `@types/react-dom` | `19.3.0` | MIT | React DOM TypeScript 类型声明 | https://github.com/DefinitelyTyped/DefinitelyTyped |

## 安全审计记录

- 执行 `npm.cmd install` 自动审计结果：`found 0 vulnerabilities`（0 个已知安全漏洞）。
