# 凑一桌 · Table Club

[在线桌游馆](https://cogniflux.me/games/) · [开房](https://cogniflux.me/room/new) · [加入](https://cogniflux.me/room/join) · [我的](https://cogniflux.me/room/me) · [English](https://cogniflux.me/games/?lang=en) · [MIT](LICENSE)

凑一桌是中英双语的桌游馆。首页开房可以先邀请好友，也可以自己先选游戏。在游戏大厅开房会预选该游戏。等人、入座、开局、观战、结算和换游戏都沿用同一条房间链接。

| 游戏 | 可开局人数 | 玩法 |
| --- | --- | --- |
| [忍者之夜 · Night of the Ninja](https://cogniflux.me/ninja/) | 2 或 4–11 | 身份推理 |
| [印加宝藏 · Incan Gold](https://cogniflux.me/incan-gold/) | 3–8 | 探险寻宝 |
| [怒海求生 · Lifeboat](https://cogniflux.me/tide-room/) | 4–8，取决于扩展 | 谈判博弈 |
| [以色列麻将 · Tile Rummy](https://cogniflux.me/rummy/) | 2–6 | 数字拼组 |
| [七大奇迹 · Seven Wonders](https://cogniflux.me/wonders/) | 3–7 | 文明建设 |
| [璀璨宝石 · Splendor](https://cogniflux.me/splendor/) | 2–4 | 资源经营 |

## 以色列麻将

房主可以在创建房间时或开局前的「桌面设置」中调节回合时间，默认 90 秒，支持 60–180 秒（30 秒一档）和不限时。关闭「出牌提示」对全桌生效，不影响撤销和合法性检查。旧对局沿用原有的 60 秒和提示设置。

## 一起玩

- **邀请**　开房时确认预填昵称，房间名和密码可选。分享链接或以 T 开头的 8 位房间码。密码另发给朋友。原版房间可继续用原邀请，也可在「加入房间」里选择原游戏、输入旧码。
- **入座**　每间房容纳 20 位真人，包含观众。电脑只占桌上座位。选游戏后再设座位上限和玩法，至少有一位真人入座，人数符合游戏规则即可开局。空座不影响主动观战。
- **电脑昵称**　每款游戏有独立的中英文名字。璀璨宝石的三位商人是伊莎贝拉、马尔科和萨菲雅。若同桌真人已使用该名字的中文或英文写法，电脑会另取一个名字。切换语言不改变座位、难度或身份。
- **璀璨宝石**　建房时可选入门、标准、困难或化境。房主在「桌面设置」里能分别调整每个电脑座位，指定先手或随机先手。至少两人入座即可开局，也可点「补齐电脑并开始」。化境使用原版服务器推演，每步通常需 5–10 秒，多桌同时推演时会排队。
- **下一局**　六款游戏均在开局时锁定阵容。后来者可以观战或排队。房主返回准备阶段时，在线候补按顺序入座，必要时接替电脑。换游戏会重置座位、电脑和玩法，保留成员、聊天和主动观战选择。
- **找回房间**　暂时掉线可通过原链接重新进入。主动退出对局并确认电脑接管后，本局无法再拿回手牌。最后一人离开或整间房持续 24 小时无人活动，房间关闭。
- **战绩**　新房间的记录在[个人页](https://cogniflux.me/room/me)查看。已完赛的璀璨宝石支持匿名上帝视角，持回放链接可看所有座位的预留牌、牌堆和逐步操作。个人视角仅向本人开放。中止对局可回看，不计胜负。[荣誉墙](https://cogniflux.me/room/honors)保留首次获得各项荣誉的对局。想跨设备保留身份，请在清除浏览器数据前绑定通行密钥。
- **隐私**　[排行榜](https://cogniflux.me/room/scores)默认不展示个人成绩，可在个人设置里自愿开启或关闭。按游戏、月份或总榜、真人场或含电脑场分别统计。按胜场排序，胜场相同时比较胜率。好友关系需要双方确认。

## English

Table Club lets friends meet before choosing a game. **Host** opens a shared room. Hosting from a game lobby preselects that game. Send the room link or its eight-character code to friends and share any password separately. The same link works when you change games. Each player can switch languages independently.

Up to 20 people can join, including spectators. Bots occupy seats. You can start with any supported player count and at least one human at the table. All six games have fixed lineups. Late arrivals can watch or queue for the next match. Returning to the lobby seats online players in queue order, replacing bots if necessary.

**Splendor** offers Easy, Normal, Hard and Master bots. In **Table setup**, the host can set a different level for each seat and choose who starts. Play with two or more occupied seats or select **Fill with bots & start**. Master uses the original server search and usually takes 5–10 seconds per move. Simultaneous searches take turns.

Each game has its own bilingual bot names. In Splendor, the usual merchants are Isabella, Marco and Safiya. Bots use an alternate name if a player already uses either translation.

**Profile** contains match history, personal replays, awards and friends. Anyone with a completed Splendor replay link can see the entire game, including all reserved cards and deck order. Human players are identified by seat only. Bots keep their merchant names. Personal views remain private. Save your guest profile with a passkey before clearing browser data. Rankings require opt-in and separate human-only games from games with bots. Original invites and solo play remain available. Previous standalone matches are not imported.

## 运行与测试

[运行和部署说明](docs/operations.md)包含本地预览、游戏目录映射、数据库迁移、备份及恢复演练。静态目录可以独立预览。统一房间需要 Node.js、PostgreSQL 和相应游戏项目。仓库包含房间服务和对接层，各游戏的规则代码和资源由各自的项目提供。

- 只看目录可以运行 `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`，打开[中文首页](http://127.0.0.1:8080/)或[英文首页](http://127.0.0.1:8080/?lang=en)。
- 使用 Node.js 22.14 或更新版本。执行 `npm ci --ignore-scripts` 后运行 `npm test`。数据库集成测试默认跳过，可用独立测试库和六套游戏目录启用。
- [dist/games.js](dist/games.js) 定义游戏、原房间码格式和合法人数。[dist/boxes.js](dist/boxes.js) 绘制桌游盒。首页各游戏等权，骰子从当下可见的候选中等概率选择。语言、音效、收藏和最近打开的游戏保存在浏览器中。
- 新增可联机的游戏还需在 [server/engines.mjs](server/engines.mjs) 注册规则源和设置，提供 [适配器](server/adapters/)、公开观战视图和双语牌桌入口，运行迁移同步目录。发布前测试行动权限、断线重连、结算和逐步回放。

## 许可与素材

本站源代码、骰子、原创标志与数字牌插图使用 [MIT 许可](LICENSE)。原桌游名称、商标及原版游戏美术权利归各自权利人。背景图沿用各线上版本的原创插画。《忍者之夜》《印加宝藏》《怒海求生》《七大奇迹》的 MIT 许可和署名见 [LICENSE](LICENSE)。《璀璨宝石》的港口插图随本项目展示，另行使用该图请联系作者。

字体为 Noto Serif SC、Ma Shan Zheng、Zhi Mang Xing 与 Kalam 的子集，相关 SIL OFL 文本随 [字体文件](dist/assets/fonts) 分发。本项目为非官方的在线桌游平台。
