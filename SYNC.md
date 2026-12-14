# Japanese 365 · GitHub Pages

公开课程入口为 https://livia-chen.github.io/japanese-365/ 。在仓库 Settings → Pages → Build and deployment 将 Source 设为 GitHub Actions。

推送到 main 后，Pages 工作流会对 data/lessons、data/reference、config、schema、web 或工作流本身的修改运行校验并发布。也可手动运行。编辑课程时保持 day 唯一，文件名采用 day-NNN.json。知识库专题通过 id 和 linkedDays 关联课程。未知音调使用 null。

在 web/ 使用 Node 24，运行 npm ci 和 node build.mjs --pages。发布目录为 web/dist/pages，只包含 index.html、app.js、style.css 和 courses.json。资源使用相对路径。公开构建只读取课程、知识库和配置，不读取 private/feedback。仓库本身公开，请勿提交笔记、反馈、私人备份或凭据，包括 private/ 目录。

笔记、掌握度、收藏、练习、学习进度和自行导入的课程按浏览器保存在本地。网站更新后可继续使用。更换设备或清理浏览器前，在「数据管理」下载 JSON 备份。在目标浏览器打开同一页面，选择备份，校验预览后确认恢复。恢复会替换当前浏览器的记录。旧私人站点的个人备份可按相同步骤导入。跨设备自动同步需另行配置私人存储。

Actions 使用 GitHub 自动签发的短期权限。只上传静态输出目录，部署后通过匿名 HTTPS 请求检查子路径主页、脚本、样式和公开课程。部署失败时查看 Actions 中的 Pages 工作流。
