# 静态网站部署说明 (Deployment Guide)

**PIXEL GIF Studio V0.1** 为纯前端静态站点，所有 Canvas 渲染、GIF 编码、ZIP 打包均在用户浏览器本地完成，无需任何后端服务器或环境变量。

项目已在 `vite.config.ts` 中配置 `base: './'`，支持部署在任意根域名或子路径下（如 GitHub Pages 仓库子路径）。

## 构建产物

执行以下命令生成可部署的静态文件（输出在 `dist/` 目录）：

```bash
npm install
npm run build
```

## 推荐部署方式

### 1. Cloudflare Pages（推荐，免费不限带宽）

1. 将 `pixel-gif-studio` 目录推送至 GitHub 仓库。
2. 登录 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
3. 填写构建配置：
   - **Framework preset**：`Vite`
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
   - （若项目位于仓库子目录，在 **Root directory** 填入 `pixel-gif-studio`）
4. 点击 **Save and Deploy** 即可上线。

### 2. Vercel

1. 在 Vercel 导入 GitHub 仓库。
2. Framework Preset 自动识别为 `Vite`：
   - **Build Command**：`npm run build`
   - **Output Directory**：`dist`
3. 点击 **Deploy** 完成发布。

### 3. Netlify

1. 登录 Netlify → **Add new site** → **Import an existing project**（或直接把本地生成的 `dist/` 文件夹拖入 Netlify Drop）。
2. 构建配置：
   - **Build command**：`npm run build`
   - **Publish directory**：`dist`

### 4. GitHub Pages

1. 在仓库根目录添加 `.github/workflows/deploy.yml`，运行 `npm ci && npm run build`，并使用 `actions/upload-pages-artifact` + `actions/deploy-pages` 发布 `dist/` 目录。
2. 在仓库 **Settings → Pages** 中将 Source 设为 **GitHub Actions**。

## 部署后验证清单

- 页面可正常加载，无资源 404（因 `base: './'`，相对路径均可用）。
- 点击「加载测试样例」并导出 `.gif` / `.zip` / `.png`，确认浏览器可正常触发下载且右侧 GIF 核验图正常播放。
