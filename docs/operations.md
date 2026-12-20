# 桌游馆运行说明

## 选用静态目录或完整平台

仅使用首页时，静态托管 `dist/` 即可。默认目录的游戏链接指向各自的线上大厅。完整平台使用同源的目录、房间服务和六款游戏前端。当前启用统一入口的站点为生产域名和 `localhost:19371`。迁移域名时同步修改首页和各游戏入口中的域名判断、目录链接、代理配置、来源设置及内容安全策略，并提前制定通行密钥迁移方案。

## 本地运行

使用 Node.js 22.14 或更新版本、PostgreSQL 16 和专用开发数据库。以下示例假设本地当前用户有建库权限。也可用 `PGHOST`、`PGPORT`、`PGUSER`、`PGDATABASE` 或 `DATABASE_URL` 指向已有开发库。不要将连接参数、密钥和数据库备份放在静态目录或提交至仓库。

```sh
npm ci --ignore-scripts
createdb tableclub_dev
export PGDATABASE=tableclub_dev
export CLUB_ORIGIN=http://localhost:19371
export PORT=19371
export GAME_PATHS="$PWD/games.local.json"
```

在 `games.local.json` 写入本机具备使用权限的游戏项目根目录。下方为路径示例，每个目录都要包含对应的服务端规则和带有 `ClubTable` 支持的前端。可以省略未安装游戏的键，相应游戏在通用房间内将不可选。

```json
{
  "ninja": "/opt/games/ninja",
  "incan": "/opt/games/incan",
  "tide": "/opt/games/tide",
  "rummy": "/opt/games/rummy",
  "wonders": "/opt/games/wonders",
  "splendor": "/opt/games/splendor"
}
```

```sh
npm run migrate
npm test
npm start
```

打开 [本地首页](http://localhost:19371/games/) 和 [新房间](http://localhost:19371/room/new)。使用两个独立浏览器配置文件模拟两位玩家。开发模式提供游戏静态资源，原版房间接口仍由原游戏服务提供。

数据库集成测试要求六个项目齐全。在独立测试库中以允许创建 schema 的用户运行 `CLUB_TEST_DATABASE=1 npm test`。测试使用随机 schema，结束后移除该 schema。不要对在线库运行集成测试。迁移有内容校验，后续改动请追加有序的 SQL 文件，保留已执行文件的内容。

## 数据和入口

| 路径或模块 | 用途 |
| --- | --- |
| `/games/` | 首页及静态资源，仅公开 `dist/` |
| `/room/new`、`/room/join`、`/room/<code>` | 空房、入房及正在使用的房间。`?game=incan` 可预选游戏，`?lang=en` 可指定语言 |
| `/room/me`、`/room/past`、`/room/replay` | 身份、历史和回放。已完赛的璀璨宝石默认显示匿名上帝视角，参赛者可切换至个人视角 |
| `/room/honors`、`/room/scores`、`/room/friends` | 荣誉、排行榜、好友 |
| `/club-api/`、`/club-play/<game>/` | 同源 JSON 接口和牌桌文档。游戏静态资源由各自的目录提供 |
| `server/rooms.mjs`、`server/matches.mjs` | 房间行锁、角色和座位检查、服务端落子、电脑节奏、结算与荣誉 |
| `dist/room/bot-names.js` | 六款游戏的中英文电脑昵称、重名处理和旧编号兼容。每款游戏的名字对按固定顺序维护，新增商人时保留已有下标 |
| `server/history.mjs` | 起点和每 16 步的完整状态、中间变更及按座位还原的回放 |
| `server/shared-replay.mjs` | 只按单个对局 ID 还原已完赛璀璨宝石的匿名回放，不提供公开列表 |

14 张业务表按职责分组。另有 `club_migrations` 记录迁移版本和校验值。

- 身份和关系使用 `users`、`user_identities`、`sessions`、`friendships`。
- 聚会使用 `games`、`rooms`、`room_members`、`room_messages`。房间最多保留最近 60 条聊天，关闭后移除聊天和成员。
- 对局使用 `matches`、`match_players`、`match_events`、`match_snapshots`。开局时固定参赛名单，个人回放限制在参赛者本人当时能看到的信息，电脑接管后不再开放后续私人视角。
- `GET /club-api/shared-replay?id=<uuid>` 仅当数据库中游戏为 `splendor` 且状态为 `finished` 时返回匿名全桌回放。历史链接和新链接通用，房间换游戏或关闭后仍有效。响应按字段提取牌面、筹码、座次和操作，不含姓名、账号、头像、房间码、原始日志、聊天和时间戳。仅开局即为电脑的座位带有固定商人表下标，真人及中途托管的座位均为 `null`。无需创建访客。其他游戏、进行中、中止和未知对局返回相同的未开放结果。`GET /club-api/replay` 仍仅供参赛者本人使用。
- 荣誉使用 `achievements`、`user_achievements`。排行榜由已结算结果计算，排除中止、接管及未授权公开的成绩。

访客通过浏览器会话识别。当前有效期为 180 天，服务器只保存会话摘要。通行密钥需要支持 WebAuthn 的安全环境。不要将私有牌面、会话、密码或完整状态写入分享链接、公开日志或分析服务。数据库备份包含私人信息，应限制访问。

## 发布与恢复

1. 生产示例见 [Web 服务](../deploy/table-club.service)、[数据库服务](../deploy/table-club-db.service) 和 [Nginx](../deploy/table-club-https.conf)。这是单台主机的路径示例。数据库只开放本机 Unix 套接字，应用仅监听回环地址。外部仅开放 HTTPS 反代。HTTP 跳转与代理参数见 [HTTP](../deploy/table-club-http.conf) 和 [代理](../deploy/table-club-proxy.conf)。
2. 由库所有者备份并执行迁移。应用使用独立的最小权限角色。只给目录和荣誉定义表读取权限、其他业务表增删改查权限及所需序列使用权。应用无需超级用户、建库或迁移权限。
3. 将服务代码和静态文件分别放入版本目录，配置真实游戏源路径。规则引擎和游戏前端需成对发布。开局时保存引擎版本摘要，正在进行的对局遇到不同版本会拒绝继续写入。升级规则前先确认相关对局结束或保留旧版本服务，并用历史样本检查回放视图兼容性。
4. 分别验证游戏入口、原有邀请、静态缓存及离线包。确认 `nginx -t`、本机 `/healthz`、六个牌桌和新房间正常后再切流量。故障时回退配套的入口、静态文件、服务及代理配置。保留业务数据，先确认旧版本兼容新结构。
5. [备份脚本](../deploy/backup.sh)仅用于所示的本机 PostgreSQL 16 目录。由管理员手动运行。它生成私有归档和校验值，用独立临时库做一次完整恢复并只删除该临时库。归档不含角色、权限或部署配置。恢复到新环境时需要重新配置这些项。实际恢复先在新库验收，再切换连接。不要用演练覆盖在用库。
6. 本机备份只覆盖误操作等风险。主机或磁盘损坏时需要独立加密副本或托管数据库的恢复能力。备份脚本不会安排定时任务。使用 RDS 时需按实际网络、TLS、账密、备份与恢复配置替换本机数据库服务，并调整 Web 服务的网络访问范围。
