# 个人分流规则

给 Shadowrocket、Clash Verge 和 OpenClash 使用。每份清单只描述匹配条件，策略组、节点和默认出口由客户端配置决定。Mihomo 读取这类文本时使用 `behavior: classical` 和 `format: text`。

## 清单与建议顺序

按表格从上到下匹配。手动例外优先，AI 在社交和通用 Apple 规则之前。游戏共用一个可手动切换的组，默认直连。未命中时继续匹配客户端的其他规则，最终默认直连。

| 清单 | 覆盖范围 | 建议去向 |
| --- | --- | --- |
| [Direct.list](Direct.list) | 手动指定直连 | DIRECT |
| [Proxy.list](Proxy.list) | 手动指定代理 | 手选代理 |
| [AppleIntelligence.list](AppleIntelligence.list) | Siri、听写、私有云计算与扩展的指定主机 | AI |
| [Claude.list](Claude.list) | Claude、Claude Code、Anthropic | AI |
| [Cursor.list](Cursor.list) | 编辑器、云端代理与下载 | AI |
| [Grok.list](Grok.list) | Grok、xAI、相关登录与 grok.x.com | AI |
| [Muse.list](Muse.list) | Muse、Meta AI、Llama、Vibes | AI |
| [OpenAI.list](OpenAI.list) | ChatGPT、API、登录与资源 | AI |
| [X.list](X.list) | X、Twitter、短链与媒体 | X |
| [Meta.list](Meta.list) | Facebook、Instagram、WhatsApp、Threads、Messenger、账户与 Quest | Meta |
| [PlayStation.list](PlayStation.list) | PSN、商店、游戏与更新下载 | 游戏 |

**旧订阅迁移**　原 `SpaceX.list` 已删除，改用 Cursor、Grok、X 三份。原 `Meta.list` 拆成 Meta 和 Muse 两份。仅保留旧链接会漏掉规则。Direct 和 Proxy 仅供手工维护，文件只有注释时应跳过，不生成空的规则提供器。

Grok 的 `grok.x.com` 要先于 X 的 `x.com`。Muse 的 `ai.meta.com`、`aidemos.meta.com` 要先于 Meta 的 `meta.com`。仅凭域名无法区分同一主机上不同页面或共享登录流量。若只有 IP，可能命中更宽的 ASN 规则。

## 修改和检查

- 这是公开仓库。不要上传订阅地址、密钥、内网信息或含私人标识的域名。
- 查看清单头部的服务范围和来源。优先核对官方文档，社区清单提供候选。共享服务只写确认过的具体主机。短时访问失败不作为删规则的依据。
- 一行一条，使用小写域名。精确主机写 `DOMAIN,host.example.com`，整组子域写 `DOMAIN-SUFFIX,example.com`。保留已有的 `IP-ASN,编号,no-resolve`。同一域名只放一处，手动清单允许覆盖服务清单下更具体的子域。
- 在根目录用 Node.js 22 或更新版本运行以下命令，无需安装依赖。

```sh
node --check scripts/update_rules.mjs
node scripts/validate.mjs
node --test scripts/validate.test.mjs
```

检查包括缺失或空的服务清单、格式、重复、父子域覆盖、常见公共后缀和部分共享域名。单标签后缀只允许 PlayStation 清单原有的 `playstation`。检查范围有限，域名用途和可用性仍需核实。

推送到 main、向 main 提交拉取请求或手动运行 [Validate personal rules](https://github.com/Hsiao0427/shadowrocket-rules/actions/workflows/validate.yml) 时，GitHub Actions 会执行相同检查。检查只读，直接提交后才会出结果，失败不会自动回滚。这项只读检查不调用模型，也不部署客户端。

`scripts/update_rules.mjs` 是独立的手动维护工具。联网执行 `plan` 时会检查服务清单的来源，设置了 `OPENAI_API_KEY` 时还会请求模型。手动审核后用 `apply` 复查新增主机，整批通过校验才写入。两份手动清单不参与自动增补。

## 客户端规则发布

[发布任务](https://github.com/Hsiao0427/shadowrocket-rules/actions/workflows/publish.yml) 在北京时间每天 07:17 排程，也会在根目录清单、来源或构建代码提交后运行。GitHub 可能延迟启动。上方只读检查和本任务分开。个人清单仍由维护者编辑，定时运行只读取已经提交的清单。

客户端只订阅 [published](published/) 下的稳定文件。例如 [OpenAI.list](https://raw.githubusercontent.com/Hsiao0427/shadowrocket-rules/main/published/personal/OpenAI.list) 和 [gfw.list](https://raw.githubusercontent.com/Hsiao0427/shadowrocket-rules/main/published/public/gfw.list)。格式为 classical text，所有客户端共用。域名优先，asn 目录放在域名规则后、GFW 前。按 [manifest.json](published/manifest.json) 里的 count 跳过空表。一个提交发布整批文件，各客户端刷新时间可能不同。

每个公共仓库固定到一个提交后再下载。来源超期、网络失败、格式异常、关键样例未通过、单表增删合计超过 15%（至少允许 3 条）或全批超过 500 条都会阻止本次发布。无内容变化不提交。失败时已发布文件保持原样。大幅变化需核对后手工更新基线。发布历史可在 [提交记录](https://github.com/Hsiao0427/shadowrocket-rules/commits/main/published) 查看。

如需回退，在发布任务的 Run workflow 中填写历史稳定提交的完整 SHA 到 rollback。只恢复 published 并暂停后续发布。修正源文件后，留空 rollback，勾选 resume 重新检查。客户端下一次成功拉取时才会看到恢复的版本。

### 公共数据来源与许可

[来源路径](sources.json) 与清单中的提交号可定位原文，原项目作者保留各自权利。public 目录是以下公开规则的转换版本，按 [GNU GPL v3](licenses/GPL-3.0.txt) 提供。[转换脚本](scripts/publish.py) 提取域名，转换精确匹配和后缀语法，并去除重复项。各版本的变更日期见 Git 提交时间。

- [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat) 提供服务分类。
- [Loyalsoldier/clash-rules](https://github.com/Loyalsoldier/clash-rules) 提供 GFW。
- [TG-Twilight/AWAvenue-Ads-Rule](https://github.com/TG-Twilight/AWAvenue-Ads-Rule) 提供广告域名。
