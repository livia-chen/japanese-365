# Japanese 365 私人站点同步

正式入口为 https://japanese-365-lc.violor1989.chatgpt.site 。继续使用同一所有者的 ChatGPT Sites 项目和原 DB 绑定。权限必须只含所有者，无共享组、外部来宾或额外编辑者。禁止改用公开静态托管。

## 实际部署

GitHub 私有仓库 livia-chen/japanese-365 的 main 保存数据与 web/ 源码。独立的 Sites 私有源码库保存 web/ 内容、此说明、SOURCE.json 和 .openai/hosting.json。Cloudflare Worker 使用服务端身份头 oai-authenticated-user-id，缺少身份返回 401。仅可信 Sites 网关可以提供此身份。不能将同一 Worker 公开挂到未经认证的域名。个人记录在 D1 的 journal 表中按站点用户 ID 和 revision 保存，过期写入返回 409。历史反馈仅经认证接口传给本人，不进入客户端资源。勿把生成目录或原始反馈放入站点源码、日志或 Actions 制品。

## 内容结构

- data/lessons/day-NNN.json 必须符合 schema/lesson.schema.json，编号以 day 为准。新建前检查最新 main、最大编号和路径是否已存在。更新现有文件先取当前 blob SHA，禁止覆盖并行变更。原始反馈只写 private/feedback/day-NNN.json，并通过 schema/feedback.schema.json 校验。自评、测验成绩、站内练习彼此独立。未知音调保留 null。
- data/reference/*.json 自动按唯一 id 加载。每份含 schemaVersion 1、id、title、linkedDays、sections，可加 level、scope、pitchNote、examples 和 sources。每节含 title 及 rows 或 items。rows 是对象数组，columns 可指定顺序，新增列自动展示。items 支持 title 和 text。时间专题保留 hours 和 minutes 两节及连续唯一的整数 value。常规新专题不需要改程序。专用工具在 reference.js 的 tools 中注册。
- config/learning.json 控制配色、复习间隔、上海时区和 PNG 尺寸。站内导入在个人记录上按 day 覆盖显示，不写回 GitHub。个人备份包括导入内容、自评、笔记、收藏、错题和进度，恢复会替换这些记录。GitHub 更新不得清空或替换 DB。

## 更新与验证

1. main 推送后 .github/workflows/verify.yml 自动校验课程、反馈、专题、配置和程序，在私有 CI 上运行单元测试、浏览器回归和线上匿名访问检查。GitHub Actions 不持有 Sites 密钥。站点关联的“同步 Japanese 365 私人课程”任务按 Asia/Shanghai 每天 08:30、12:30、20:30 检查变更。网页每分钟和重新进入前台时读取已部署版本与个人记录，编辑或弹窗期间延后。
2. 任务先检查权限和上次成功部署对应的源码版本。比较 SOURCE.json 的 commit 与最新 main 的 data/lessons、data/reference、private/feedback、config、schema、web 和 SYNC.md。无变化且已成功发布则结束。失败的发布要重试。保留并行更新，如两边有独立修改先合并。读取 CODEX_HANDOFF.md，确认最新 GitHub Actions 通过。
3. 在 main 的 web 目录使用 Node 24、Noto CJK 字体，执行 npm ci、node build.mjs、npm test。安装 Google Chrome 的 CI 主机可运行 node browser-ci.mjs。覆盖 375、768、1440 三种宽度、组合器、动词、单张和 ZIP 下载。node access-ci.mjs 只发匿名请求，不跟随跳转、不读取私人内容。测试数据库仅在内存中，禁止用正式学习记录做写入测试。
4. 使用 Sites 的临时凭据打开当前站点私有源码库，保留原有 .openai/hosting.json 和 DB 绑定。把已核对的 web/ 受控源码及根目录 SYNC.md 同步到站点源码根目录。将 SOURCE 指向 GitHub main 工作树的绝对路径。在站点目录执行 npm ci、node build.mjs、npm test。将 GitHub 完整 SHA 和构建打印的数据版本写入 SOURCE.json 的 commit 和 version 字段。检查 main 未变，提交推送站点源码，禁止提交任何凭据、node_modules、generated 和 dist。
5. 仅用同一源码构建的 .openai/hosting.json 与 dist/server/index.js 打包成私有部署 tar。通过 Sites save_version_and_deploy_private 使用站点源码提交 SHA 和该归档发布，确认 succeeded、固定网址和仅本人权限，再执行 node access-ci.mjs。勿使用公开发布工具。失败时保留或恢复上次可用版本，向所有者报告具体失败步骤和上次成功版本，不输出私人学习内容。站内同步面板显示已载入的数据版本及记录读写错误，部署失败查看 Actions 或关联任务。
