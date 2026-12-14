# 私人站点更新

仅处理私有 GitHub 仓库 livia-chen/japanese-365 的 main。检查 Sites 当前项目仍为仅所有者可见，若权限改变则停止并报告。不要输出学习记录。站点源代码与课程仓库分开，私有数据只在构建时读取，禁止把 generated、dist 或任何原始数据提交到站点源代码库。

1. 读取 main 最新版本，对照站点源码中 SOURCE.json 的 commit。检查 data/lessons、private/feedback、schema、config、web 是否变化。无变化则结束。更新前重新读取 CODEX_HANDOFF.md。已有文件变更需保留，不自行写回课程。不得用自评推测成绩。
2. 打开当前 Sites 源码库，将匹配的 GitHub main 工作树作为 SOURCE 环境变量（绝对路径）。保留 .openai/hosting.json 含 DB 绑定，若两处应用代码独立修改先解决冲突。运行 npm ci、node build.mjs 和 node --test test.mjs ui.test.mjs。写入 SOURCE.json 中的 commit 和数据版本，确认 main 未被并行修改，推送站点源码。按 Sites 私有部署流程打包 .openai/hosting.json 和 dist/server/index.js，使用相同项目发布，检查部署结果和所有者权限。仅对成功部署报告同步。若上次部署失败，即使源码提交已更新也需重试。
3. 失败时保留上次工作的私有部署，向所有者报告具体失败步骤。不得公开发布、修改用户记录或记录令牌。

站内“重新同步”读取上次成功部署的服务端课程、反馈和 D1 个人数据。站内导入使用 Day 覆盖层，不改写 GitHub。D1 写入通过版本检查，冲突时先保存草稿，再重新同步。备份不含 GitHub 原文件。开发预览使用 node build.mjs --preview 及受管预览工具，只绑定回环地址，模拟身份不可用于生产。
