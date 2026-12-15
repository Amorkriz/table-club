# 凑一桌 · Table Club

[在线桌游馆](https://cogniflux.me/games/) · [English](https://cogniflux.me/games/?lang=en) · [MIT](LICENSE)

独立的中英双语桌游馆。完整静态页面在 [dist/index.html](dist/index.html)，可直接打开，也可以把 dist 目录的内容放在一个独立站点或子目录中。游戏使用各自的完整 HTTPS 地址，首页不接管原有服务。

按人数和玩法筛选，点击盒子前往游戏大厅，或者掷骰子随机选一款。拿到房间码时，点「加入房间」并选好游戏，首页会校验格式后跳转至对应大厅。

| 游戏 | 人数 | 玩法 |
| --- | --- | --- |
| [忍者之夜 · Night of the Ninja](https://cogniflux.me/ninja/) | 2 或 4–11 | 身份推理 |
| [印加宝藏 · Incan Gold](https://cogniflux.me/incan-gold/) | 3–8 | 探险寻宝 |
| [怒海求生 · Lifeboat](https://cogniflux.me/tide-room/) | 4–8 | 谈判博弈 |
| [以色列麻将 · Tile Rummy](https://cogniflux.me/rummy/) | 2–6 | 数字拼组 |
| [七大奇迹 · Seven Wonders](https://cogniflux.me/wonders/) | 3–7 | 文明建设 |
| [璀璨宝石 · Splendor](https://cogniflux.me/splendor/) | 2–4 | 资源经营 |

## English

Table Club is a bilingual directory for online board games. Filter by group size or category, click a box to play, or roll the three-dimensional die to pick from the current selection. Every visible game gets an equal chance. All six games open in the selected language, including when you use the die or join a room. Players in the same room can choose different languages. To join friends, choose **Join a room**, select the game and enter the code.

Open `dist/index.html` or serve the contents of `dist/` with any static host. No installation or build is required. The directory stores preferences, favorites and recently opened game IDs in your browser. The games run on separate services.

## 预览与测试

在这个目录运行 `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`，然后打开 [中文首页](http://127.0.0.1:8080/) 或 [英文首页](http://127.0.0.1:8080/?lang=en)。用 `node --test test/catalog.test.cjs` 验证筛选、邀请地址及推荐逻辑。

首次打开时，英文浏览器进入英文版，其他浏览器默认中文。支持 `?lang=zh` 与 `?lang=en`，右上角随时切换。浏览器本地保存语言、音效、收藏和最近打开的游戏 ID，最多保留 24 个最近项目。房间码仅用于构造对应游戏的邀请地址。目前六款游戏均支持中英文。直接点击、随机选取及加入房间时，首页都会通过 `lang` 参数传递当前语言。玩家在同一房间可各自切换语言。

## 新增游戏

1. 在 dist/assets 下放一张封面。盒面按约 4:3 裁切。
2. 在 [dist/games.js](dist/games.js) 的 library 里追加一条记录。按顺序填写中英文名称、分类和一句简介。players 逐个列出支持的总人数。languages 标明游戏本身的实际语言。假设游戏在 cogniflux.me 的同名子路径下，slug 只需填目录名。
3. 使用现有的 invite 类型或添加新格式。未知格式需要先验证目标游戏的分享链接。已有四位数字、六位数字、六位字母数字及八位片段四种形式。
4. 使用 style 为 standard 的默认布局即可。也可以在 [dist/style.css](dist/style.css) 中按 style 命名单独设计盒面。标志插画在 [dist/club.js](dist/club.js) 的 crest 中。切换语言后自动刷新盒面、介绍和菜单。
5. 运行测试，在桌面和手机宽度下确认两种语言。首页没有固定推荐位，所有条目同规格显示，骰子从当前可见列表等概率选一款。显示六款时，骰面点数与陈列顺序一一对应。其他数量时点数独立于抽选，避免偏向前六款。

## 部署

只发布 [dist/](dist/) 下的文件，保留子目录结构。生产地址为 `/games/`，请让 `/games` 补上末尾的斜杠并保留查询参数。使用 Nginx 时，可参考 [HTTP 跳转](deploy/table-club-http.conf) 和 [HTTPS 静态目录](deploy/table-club-https.conf)，按自己的域名、路径调整。更新静态内容时可将 current 链接切换到新版本目录，无需重启各个游戏。

## 许可与素材

本站源代码、骰子、原创标志与数字牌插图使用 [MIT 许可](LICENSE)。原桌游名称、商标及原版游戏美术权利归各自权利人。本仓库不包含六款游戏的对局服务。

背景图沿用各线上版本的原创插画，包括[忍者之夜](https://github.com/Amorkriz/ninja-moon)、[印加宝藏](https://github.com/Amorkriz/incan-gold-table)、[怒海求生](https://github.com/Amorkriz/tide-room)、[七大奇迹](https://github.com/Amorkriz/seven-wonders-harbor)与[璀璨宝石](https://cogniflux.me/splendor/)。前四个项目的 MIT 许可和署名见 [LICENSE](LICENSE)。璀璨宝石的港口插图随本项目展示，另行使用该图请联系作者。

字体为 Noto Serif SC、Ma Shan Zheng、Zhi Mang Xing 与 Kalam 的子集，相关 SIL OFL 文本随 [字体文件](dist/assets/fonts) 分发。本页是非官方的游戏导航。
