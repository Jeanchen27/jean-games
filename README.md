# 互动游戏 · 成品静态发布包

本目录已把 7 个亲子与历史互动作品打包成**零外链、全站本地资源内置、手机/iPad/电脑自适应**的纯静态网站（总计约 3.8 MB），上传到任意免费静态托管平台即可变成可分享的 HTTPS 互动链接。

## 目录结构

| 子路径 | 作品名称 | 类型 | 备注 |
| :--- | :--- | :--- | :--- |
| `/` (`index.html`) | 互动游乐场总导航首页 | 入口页 | 支持分类筛选与一键复制单个作品分享链接 |
| `/deepblue/` | 深蓝号海底探险 | 亲子 3D | 含 39 段中文语音与音效 MP3，已去外链 |
| `/maze-3d/` | 芝麻开门 3D 迷宫寻宝 | 亲子 3D | 已切换本地 Three.js、移除 Google Fonts |
| `/maze-gem/` | 迷宫寻宝 · 心之宝石 | 亲子解谜 | 已移除 Google Fonts，极速秒开 |
| `/midway/` | 中途岛 1942 · 3D 海空战 | 历史 3D | 完整 3D 海空模拟 |
| `/midway-kids/` | 中途岛小英雄 · 儿童版 | 历史 3D | 适合低龄儿童的简化版 |
| `/b2/` | 午夜之锤 · B-2 机队远程奔袭 | 历史 3D | 已切换本地 Three.js |
| `/dude44/` | 敌后 48 小时 · DUDE 44 | 历史策略 | 诺曼底空降兵 48 小时互动抉择 |
| `/assets/three.min.js` | 全站共享 Three.js 引擎 | 公共资源 | 5 款 3D 作品共用一份本地脚本，二次加载零等待 |

---

## 三种 1 分钟免费上线方式（任选其一）

### 方式 1：Cloudflare Pages（最推荐，国内访问最稳、免费不限流量）
1. 登录 Cloudflare 控制台 → 左侧 **Workers & Pages** → **Create** → 选 **Pages** → **Direct Upload**
2. 起一个项目名（如 `jean-games`）
3. 直接把整个 `互动游戏` 文件夹拖进上传区，点击部署
4. 约 30 秒获得永久链接：`https://jean-games.pages.dev/`（可随时在 Custom domains 绑定自己的二级域名，微信内直开体验最佳）

### 方式 2：Netlify Drop（最省事，拖拽 10 秒出链接）
1. 打开 Netlify 控制台 → **Sites** → 将整个 `互动游戏` 文件夹拖到上传区域
2. 等待 10 秒即可拿到可分享的 HTTPS 链接

### 方式 3：GitHub Pages（最适合持续追加新作品）
1. 在 GitHub 新建一个公开仓库（如 `interactive-games`）
2. 将 `互动游戏` 目录内的文件推送到仓库根目录
3. 打开仓库 **Settings → Pages → Source** 选择 `main` 分支根目录保存，即可通过 `https://<用户名>.github.io/interactive-games/` 访问

---

## 本地试玩命令

在终端进入 `互动游戏` 目录运行：

```bash
python3 -m http.server 8765
```

然后在浏览器打开 `http://localhost:8765/` 即可本地完整体验（含《深蓝号》全部 39 段中文语音）。
