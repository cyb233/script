# Tampermonkey 用户脚本

## 使用说明

1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 浏览器扩展。[Chrome](https://chromewebstore.google.com/detail/%E7%AF%A1%E6%94%B9%E7%8C%B4/dhdgffkkebhmkfjojejmpbldmpobfkfo) [Edge](https://microsoftedge.microsoft.com/addons/detail/iikmkjmpaadaobahmlepeloendndfphd) [FireFox](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
2. 选择本目录下的脚本，点击相应的 `.user.js` 文件，或在 [Greasyfork](https://greasyfork.org/) 上找到对应脚本进行安装。
3. 安装后可在 Tampermonkey 控制面板管理和配置脚本。

## 目录结构

- [`password-visibility-toggle.user.js`](./password-visibility-toggle.user.js)：双击切换任意网站密码框的可见性

- [**util/**](./util/)
  可供其他用户脚本复用的工具
  - [`dialog.user.js`](./util/dialog.user.js)：提供 Shadow DOM 弹窗及 `SchwiDialog.createDialog()`
    [README](./util/dialog)
  - [`dialog.example.user.js`](./util/dialog.example.user.js)：Shadow DOM 弹窗使用示例
  - [`script-search.user.js`](./util/script-search.user.js)：在当前网站搜索可用的用户脚本
    [简体中文](./util/script-search.zh-CN.md) [繁體中文](./util/script-search.zh-TW.md) [English](./util/script-search.en.md) [日本語](./util/script-search.ja.md)

- [**ani/**](./ani/)  
  动画疯相关脚本
  - [`ani-skip-ad-and-agreement.user.js`](./ani/ani-skip-ad-and-agreement.user.js)：动画疯跳过广告和年龄确认  
    [README](./ani/ani-skip-ad-and-agreement)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/531907-%E5%8A%A8%E7%94%BB%E7%96%AF%E8%B7%B3%E8%BF%87%E5%B9%BF%E5%91%8A%E5%92%8C%E5%B9%B4%E9%BE%84%E7%A1%AE%E8%AE%A4)

- [**bilibili/**](./bilibili/)  
  Bilibili 相关脚本
  - [`bili.user.js`](./bilibili/bili.user.js)：颜色标识 B 站收藏番剧作品更新状态  
    [README](./bilibili/bili)
  - [`bili-digital-card.user.js`](./bilibili/bili-digital-card.user.js)：Bilibili 收藏集奖励筛查  
    [README](./bilibili/bili-digital-card)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/523758-bilibili-%E6%94%B6%E8%97%8F%E9%9B%86%E5%A5%96%E5%8A%B1%E7%AD%9B%E6%9F%A5%E8%84%9A%E6%9C%AC)
  - [`bili-gift-box.user.js`](./bilibili/bili-gift-box.user.js)：Bilibili 盲盒统计  
    [README](./bilibili/bili-gift-box)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/534331-bilibili-%E7%9B%B2%E7%9B%92%E7%BB%9F%E8%AE%A1)
  - [`bilibili-dynamic-screening.user.js`](./bilibili/bilibili-dynamic-screening.user.js)：Bilibili 动态筛选  
    [README](./bilibili/bilibili-dynamic-screening)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/524990-bilibili-%E5%8A%A8%E6%80%81%E7%AD%9B%E9%80%89)
  - [`bilibili-party-square.user.js`](./bilibili/bilibili-party-square.user.js)：Bilibili 庆会广场  
    [README](./bilibili/bilibili-party-square)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/527547-bilibili-%E5%BA%86%E4%BC%9A%E5%B9%BF%E5%9C%BA)
  - [`emojis.user.js`](./bilibili/emojis.user.js)：下载 Bilibili 直播间的 Emojis  
    [README](./bilibili/emojis)

- [**ehentai/**](./ehentai/)  
  e站相关脚本
  - [`eh.user.js`](./ehentai/eh.user.js)：e站收藏统计  
    [README](./ehentai/eh)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/477539-e%E7%AB%99%E6%94%B6%E8%97%8F%E7%BB%9F%E8%AE%A1)

- [**github/**](./github/)
  GitHub 相关脚本
  - [`github-issue-pr-scanner.user.js`](./github/github-issue-pr-scanner.user.js)：扫描个人及可选组织仓库中的 Issues 与 Pull Requests，支持筛选和分页
    [README](./github/README.md)

- [**fanbox/**](./fanbox/)  
  Fanbox 相关脚本
  - [`fanbox.user.js`](./fanbox/fanbox.user.js)：Fanbox 投稿批量下载与增强脚本  
    [README](./fanbox/fanbox)
    [Greasyfork](https://greasyfork.org/zh-CN/scripts/482310-%E4%B8%8B%E8%BD%BD%E4%BD%A0%E8%B5%9E%E5%8A%A9%E7%9A%84fanbox)

详细脚本说明请参见各子目录下的 README 或根目录 [README](../)。

## 相关链接

- [爱发电](https://afdian.net/@Schwi)
- [fanbox](https://schwi.fanbox.cc/)
