# 微信小程序小组开发手册

> 适用场景：课程小组开发微信小程序，代码托管在 GitHub 私有仓库，用微信开发者工具开发和上传。  
> 整理日期：2026-12-30。开发者工具界面会随版本更新，菜单名称可能变化；Git 命令部分不受影响。

## 文档导航

| 文档 | 讲什么 | 什么时候看 |
|---|---|---|
| [01 首次配置与 GitHub 接入](./01-首次配置与GitHub接入.md) | 账号与权限、项目目录、`.gitignore`、第一次推送、令牌、组员克隆 | 新成员加入、重装电脑、第一次配置仓库 |
| [02 Git 命令速查](./02-Git命令速查.md) | 配置、提交、分支、合并、撤销、分支和提交的命名规范 | 忘记命令时直接翻 |
| [03 团队协作规范与 PR 流程](./03-团队协作规范与PR流程.md) | 每天怎么拉、改、提、推，PR 审核，冲突处理，上传体验版 | 开始写功能之前 |
| [04 常见问题与排错](./04-常见问题与排错.md) | `pathspec`、认证失败、push 被拒、冲突、令牌泄露等 | 看到报错先查这里 |

## 先分清几个东西

| 名称 | 是什么 | 在小组里用来做什么 |
|---|---|---|
| **Git** | 版本管理工具，记录代码的每一次变化 | 提交、建分支、拉取、推送 |
| **GitHub 网页** | 远程代码仓库的网站 | 建仓库、加组员、发起和合并 Pull Request、看代码 |
| **GitHub Desktop** | GitHub 的桌面客户端（可选） | 不想敲命令时用；和 Git 命令做的是同一件事 |
| **开发者工具「源代码管理 / 版本管理」** | 微信开发者工具内置的 Git 图形面板 | 查看修改、提交、分支、拉取、推送 |
| **开发者工具「上传」** | 把代码上传到微信后台，生成**开发版本** | 做体验版、提交审核、发布用，**不是 `git push`** |

一条经验：**图形界面和 Git 命令操作的是同一个本地仓库**。界面点不动或找不到入口时，用终端命令总能完成。

## 先认清项目目录

以本组当前的 TypeScript 模板为例：

```text
MyMiniProgram01/                    ← 项目根目录，也是 Git 仓库根目录
├── .git/                           Git 自己的数据，不要手动改、不要删
├── .gitignore                      必须在项目根目录
├── project.config.json             小程序项目配置（可以提交）
├── project.private.config.json     本机私有配置（不要提交）
├── package.json                    （有的话还有 package-lock.json）
├── tsconfig.json
├── miniprogram/                    小程序源码目录
│   ├── app.json / app.ts / app.wxss
│   ├── pages/index/、pages/logs/
│   └── ...
└── typings/                        类型声明
```

两个最容易搞错的地方：

1. **`.gitignore` 放在项目根目录**（和 `project.config.json` 同级），不是 `miniprogram/` 里面。
2. 开发者工具「导入项目」选的是**含 `project.config.json` 的根目录**；这个模板的 `app.json` 在 `miniprogram/` 里，不要只导入 `miniprogram/`。

<a id="roles"></a>

## 角色与权限

### 微信公众平台后台（小程序账号）

在 [微信公众平台](https://mp.weixin.qq.com/) 的「成员管理」里添加。按官方权限表：

| 角色 | 主要能做什么 | 建议给谁 |
|---|---|---|
| **管理员** | 全部权限，包括成员管理、提交审核、发布、账号设置等 | 组长 / 账号注册人 |
| **运营者** | 登录后台、提交审核、发布、回退、微信支付、推广、暂停服务等；**不含开发者工具上传代码的权限** | 负责发布的人；课程小组一般不用额外给 |
| **开发者** | 用开发者工具开发、预览、真机调试、**上传代码到开发版本**；配置服务器域名、消息推送；管理腾讯云 | 写代码的组员（必须给，否则上传/预览受限） |
| **数据分析者** | 查看数据统计 | 需要看数据的人 |
| **体验成员** | 只能使用体验版小程序，不能登录后台 | 测试同学、老师、答辩演示 |

### GitHub 仓库

| 权限 | 能做什么 | 建议给谁 |
|---|---|---|
| Owner / Admin | 管理仓库、加人、删除仓库等 | 组长 |
| **Write**（协作者） | 克隆、推送分支、创建 PR | 写代码的组员 |
| Read | 只能看 | 只查看的人 |

微信后台的「成员」和 GitHub 的「协作者」是两套权限，**两边都要加**。

## 日常最短路径

第一次配置好后，每天基本就是这几步：

```bash
git switch main
git pull
git switch -c feature/home-page

# 在微信开发者工具里写代码、编译、测试

git add .
git commit -m "feat(home): 做了什么"
git push -u origin feature/home-page

# 到 GitHub 网页创建 Pull Request，等组长合并
```

合并之后：

```bash
git switch main
git pull
```

> 第一次推送某个分支加 `-u`，以后同一个分支直接 `git push` 即可。

## 五条铁律

1. **先拉再写，写完就推**：开工先 `git pull`，不要攒一周才推。
2. **不在 `main` 上直接写功能**：一人一分支，通过 Pull Request 合并。
3. **不提交** `project.private.config.json`、`node_modules/`、任何 Token/密钥（详见 [01](./01-首次配置与GitHub接入.md) 和 [03](./03-团队协作规范与PR流程.md)）。
4. **公共文件由一个人统一改**：`app.json`、`app.ts`、`app.wxss`、`package.json` 等容易冲突，改之前先在群里说一声。
5. **上传体验版/发布由一个人负责**：一般是组长在合并最新 `main`、重新编译测试后统一上传。

## 遇到问题怎么办

1. 先看完整报错原文，不要只截最后一行；
2. 查 [04 常见问题与排错](./04-常见问题与排错.md)；
3. 还解决不了，在群里发这四条命令的输出（**先检查有没有 Token 等敏感信息**）：

```bash
git status --short
git branch -vv
git remote -v
git log --oneline --graph --all -10
```

以及报错的完整文字。**不要**随手执行 `git reset --hard`、`git push --force`，这两个命令可能让别人或自己的代码丢失。

## 官方参考

- [微信开发者工具下载](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- [微信开发者工具：Git 版本管理](https://developers.weixin.qq.com/miniprogram/dev/devtools/git.html)
- [小程序协同工作和发布（成员与权限）](https://developers.weixin.qq.com/miniprogram/dev/framework/quickstart/release.html)
- [Git 官方文档](https://git-scm.com/docs)
- [GitHub：管理个人访问令牌](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
