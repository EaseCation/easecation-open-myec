# easecation-user-center mock backend

用于给 `easecation-user-center` 前端 Demo 提供最小可用接口。

目标：

- 保持与主项目常用接口路径一致
- 返回简单、稳定、可预测的数据
- 让前端在无真实后端时也能正常演示

## 快速启动

在仓库根目录一键启动（推荐）：

```bash
yarn mock
```

仅启动 mock 后端：

```bash
cd mock-backend
yarn install
yarn start
```

默认监听：`http://localhost:9000`

## 环境变量

- `MOCK_BACKEND_PORT`：服务端口（默认 `9000`）
- `PORT`：服务端口（与 `MOCK_BACKEND_PORT` 二选一）
- `MOCK_BACKEND_HOST`：监听地址（默认 `127.0.0.1`）
- `MOCK_FRONTEND_USER_URL`：用户前端地址（默认 `http://localhost:9101`）
- `MOCK_FRONTEND_ADMIN_URL`：管理前端地址（默认 `http://localhost:9102`）

## 已覆盖的接口分组

- 用户：`/user/*`
- 登录回调与上传凭证：`/callback/*`
- 玩家信息：`/ec/*`
- 工单：`/ticket/*`
- 工单质检演示模板：`/ticket-quality/templates*`
- 反馈：`/feedback/*`
- 媒体：`/media/*`
- 商城：`/item/*`
- 公告：`/announcement*`
- 风险审批：`/risk-approval*`
- 原石礼品：`/tlgift/*`
- WIKI 绑定：`/wiki/*`
- 代理：`/proxy/*`
- 员工别名：`/staff/*`
- 脚本中心：`/script/*`
- 快捷语：`/shortcut/*`
- 委托：`/entrust/*`
- 年度总结：`/year-summary*`
- 兜底路由：未实现路径统一返回 `EPF_code=200` 的 mock 响应

## 说明

- 数据为内存态，重启后会重置。
- 模板库只读取仓库内的合成公开数据，不包含真实运营话术、处罚尺度或样本元数据。
- 玩家前端请求的工单会隐藏客服 UID、内部备注和管理员字段；管理前端仍显示昵称与真实 UID。
- 员工别名只允许设置昵称；`number` 参数会被拒绝，昵称中伪造的数字后缀也会被替换为真实 mock UID。
- 可运行 `yarn test` 校验玩家/管理端数据边界、别名契约和公开模板接口。
- 该服务默认只监听本机并仅允许两个已配置前端地址跨域访问；仍不应作为生产服务部署。
- 服务端代码使用 TypeScript（入口：`server.ts`）。
