# 素材与来源

TerraMap 是非官方同好项目，与《明日方舟》、鹰角网络不存在官方隶属或认证关系。

MIT 许可证仅覆盖本项目原创代码。游戏角色、头像、立绘、标志、剧情文字、官方地图等素材权利归鹰角网络及对应权利人，未因收录在本项目中获得重新授权。欢迎转载本项目链接、介绍或依代码许可证部署；转载相关素材时仍须保留来源并遵守原权利人的要求。

素材与证据清单：

- `dist/assets.json`：角色图像与标志。
- `dist/map-assets.json`、`dist/art-provenance.json`：官方对照素材与AI辅助绘卷说明。
- `dist/chapters.json`、`dist/story-spatial.json`：剧情节点与地点依据。
- `dist/events.json`：活动归属与可访问状态依据。
- `dist/city-geography.json`、`dist/governance.json`：地理与治理人物来源。

部分官方游戏资源经公开镜像读取；镜像网站并非官方运营网站，也不是独立的版权授权声明。默认绘卷是AI辅助的非官方美术，不能视为官方行政边界或测绘数据。

如发现资料错误、来源缺失或素材权利问题，欢迎通过 GitHub Issue 联系维护者。


## 泰拉历与活动历

泰拉纪年的剧情节点逐条链接游戏文本、官方资料或注明的百科年代。活动历的首开时刻优先依据国服官方公告，并与活动资料核对。`dist/assets/calendar/` 中的游戏活动标志为对应条目的资料图，来源及对应活动见 `dist/assets/calendar/provenance.json`。游戏图像及标志归原权利人所有。

## 留言板头像
`dist/assets/guestbook/avatar-*.webp` 为本站使用内置图像生成工具逐角色绘制的 Q 版同人头像。游戏头像仅作为人物特征参考；新图采用重新生成的构图和画风，未直接使用第三方同人插画。原始 PNG、提示词与参考来源保存在 `material/guestbook-art-v2/`，网页仅作尺寸与格式优化。旧 `avatar-*.svg` 为历史矢量草稿，不再作为当前留言头像。

角色设定及相关权利归各权利人；重新绘制不等于获得官方授权，也不能保证完全没有版权风险。10 位角色为编辑选取，并非官方人气排名。

## 多语言
英文、日文已发行角色的名称优先按游戏公开数据镜像匹配；尚未发行版本中的部分名称采用本站暂译。说明与小传由 AI 分批译写并进行语义和专名复核，不属于官方本地化。早期离线翻译模型产生的草稿已弃用，未合入最终语言包。繁体中文使用OpenCC转换。运行时仅加载本地静态语言包，不向翻译服务传送访客留言。

## 卫戍协议

[本期官网公告](https://ak.hypergryph.com/news/0787.html)与[调整公告](https://ak.hypergryph.com/news/6239)用于核对赛季和规则。盟约图标、策略发起人头像与公告横幅的原始链接和尺寸见 `dist/assets/defense/provenance.json`。游戏数据与 PRTS 图鉴来源见 `dist/defense-season.json`。

六套阵容综合参考 B 站视频和[攻略整理页](https://dazauzai.github.io/ak-sweep/)，按当期规则补充运营和替换建议。每条原视频的标题、作者、BV 号、链接及采集日点赞数见 `dist/defense-lineups.json`。视频归原作者所有，页面通过链接引导访问原作。
