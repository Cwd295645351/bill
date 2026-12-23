# 记账电脑网页

电脑浏览器入口，生产路径 `/pc/`。React + TypeScript + Vite + Ant Design，功能完整。

```bash
pnpm install
pnpm dev
pnpm build
```

开发默认 `http://localhost:4000/`，代理 `/api` 到本机 `3000`。生产构建 `base` 为 `/pc/`。

接口前缀写死 `/api/v1`，与 Nginx 同源，**不需要** `.env`、`.env.production` 或 `VITE_BASEURL`。
