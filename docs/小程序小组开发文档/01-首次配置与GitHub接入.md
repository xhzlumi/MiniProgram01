# 01 首次配置与 GitHub 接入

> 目标：把组长电脑上已有的小程序项目放到 GitHub 私有仓库，并让每个组员都能在自己的电脑上拉取、修改、推送。  
> 首次配置完成后，日常开发只看 [02 Git 命令速查](./02-Git命令速查.md) 和 [03 团队协作规范与 PR 流程](./03-团队协作规范与PR流程.md) 即可。

## 1. 准备清单

| 项目 | 说明 |
|---|---|
| 微信开发者工具 | 从[官方下载页](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)下载**稳定版 Stable Build**，Windows 选 64 位 |
| Git | 新组员电脑若在终端输入 `git --version` 报错，安装 [Git for Windows](https://git-scm.com/download/win) |
| GitHub 账号 | 每个组员一个，用于接受仓库邀请和生成自己的令牌 |
| 小程序账号 | 组长注册一个即可，拿 AppID；后台把写代码的同学加为**开发者** |
| 微信 | 每个组员用自己被加为开发者的微信号登录开发者工具 |

## 2. 小程序账号与小组分工

1. 打开 [微信公众平台](https://mp.weixin.qq.com/)，「立即注册 → 小程序」，按提示完成注册。
2. 登录后台，在「开发管理 → 开发设置」复制 **AppID（小程序ID）**。
3. 在「成员管理」里把组员加为项目成员，写代码的同学角色选 **开发者**，仅测试/演示的选 **体验成员**；组员按提示用微信确认。

**主体类型怎么选？**

- 课程小组通常由组长用 **个人** 主体注册，免费、流程简单，个人小程序不能开通微信支付、部分类目受限，但做课程作业足够。
- 一个小组只注册**一个**小程序账号，组员通过成员管理加入，不要各注册各的。
- 以后工作想把个人小程序变成公司的：可以走小程序「主体变更」（同一账号、AppID 不变，目标主体不能是个人，需材料、公证和 300 元审核费，以后台要求为准）；或者直接把代码放到公司的小程序账号里，改 `project.config.json` 中的 AppID 后重新上传，Git 仓库和代码都不用推倒重来。

更细的权限对照见 [README 的角色与权限](./README.md#roles)。

## 3. 项目目录与 `.gitignore`

本组使用 TypeScript 模板，项目根目录里既有小程序配置，也有 `miniprogram/` 源码目录：

```text
MyMiniProgram01/                    ← Git 仓库根目录（有 .git、project.config.json）
├── .gitignore
├── project.config.json
├── project.private.config.json     本机私有配置，不提交
├── package.json
├── package-lock.json              如果 npm 安装后生成了它
├── tsconfig.json
├── miniprogram/
│   ├── app.json / app.ts / app.wxss
│   └── pages/index/、pages/logs/
└── typings/
```

在**项目根目录**（与 `project.config.json` 同级）新建 `.gitignore`，内容：

```gitignore
node_modules/
cloudfunctions/**/node_modules/
project.private.config.json
.DS_Store
Thumbs.db
*.log
```

说明：

- `.gitignore` 的规则只对**还没被 Git 跟踪**的文件生效，已提交过的文件要先移出跟踪（见 [04](./04-常见问题与排错.md)）。
- `project.config.json` 含 AppID，但不是密钥，**要提交**，这样组员拉下来就能用同一个 AppID。
- 如果使用 npm 构建出 `miniprogram_npm/`：全组约定统一即可——不提交的话，拉代码后需在开发者工具里重新「构建 npm」；课程小项目如果没有第三方 npm 依赖就不用管。
- **不要**把 `.gitignore` 建在 `miniprogram/` 里。新版「源代码管理」面板里，文件名后面的灰色小字是它相对仓库根目录的路径，看到 `.gitignore  miniprogram` 就说明位置错了。

## 4. 在 GitHub 网页建空仓库

1. 登录 [github.com](https://github.com/)，右上角 **+ → New repository**。
2. Repository name 填仓库名，例如 `team-miniprogram`；描述随意。
3. 选 **Private**（私有）。
4. **不要勾** Add a README file、Add .gitignore、Choose a license——本地已经有项目文件，仓库保持完全空。
5. 点 **Create repository**。
6. 在仓库页点绿色 **Code → HTTPS**，复制形如下面的地址：

   ```text
   https://github.com/你的GitHub用户名/team-miniprogram.git
   ```

> 如果已经勾了 README 导致后面推送被拒，见 [04 的推送被拒小节](./04-常见问题与排错.md#push-rejected)。

## 5. 配置 Git 提交身份

提交记录里的作者名字和邮箱。**这不是 GitHub 登录账号**，也不要求邮箱和 GitHub 一致。

**新版界面（你截图里的「源代码管理 / GitLens」）**：没有「设置 → 用户设置」入口，直接用开发者工具底部的 **「终端」**：

```bash
git config user.name "张三"
git config user.email "zhangsan@example.com"
```

**旧版独立「版本管理」面板**：面板里的 设置（齿轮）→ 用户设置，填用户名和邮箱。

上面不带 `--global` 的命令只对当前仓库生效，推荐这样用；想对这台电脑所有仓库生效，加 `--global`。检查：

```bash
git config user.name
git config user.email
```

## 6. 初始化仓库、第一次提交

### 6.1 如果还没有初始化 Git

- 新版界面：打开项目后看「源代码管理」面板，按提示点「初始化仓库」；
- 或者直接在终端执行：

  ```bash
  git init
  ```

  新版 Git 也可以直接 `git init -b main` 指定初始分支；如果已经用 `git init` 初始化成了 `master`，等第一次提交完成后再改名（见 7.3）。

初始化后，新版界面会把文件列成 **Staged Changes（已暂存）** 和 **Changes（未暂存）**；旧版面板在「工作区」用复选框暂存。**提交前一定先检查暂存区**。

### 6.2 重点：把不该提交的文件移出暂存区

开发者工具初始化时容易把 `project.private.config.json` 一起暂存。在终端执行：

```bash
# 首次提交前：把私有配置移出暂存区，文件仍保留在本机
git rm --cached project.private.config.json

# 查看当前状态，确认 .gitignore 已存在且在根目录
git status --short

# 把 .gitignore 加入暂存区
git add .gitignore
```

`git rm --cached` 只是让 Git 不再暂存/跟踪这个文件，不会删除你电脑上的文件。如果仓库**已经有提交历史**，也可以改用 `git restore --staged project.private.config.json`（老版本 Git 用 `git reset HEAD -- project.private.config.json`）。

`git status --short` 里应能看到 `.gitignore`（类似 `A  .gitignore`），**看不到** `project.private.config.json`（它被忽略了）。

### 6.3 提交

终端方式：

```bash
git commit -m "init: 初始化小程序项目"
```

界面方式：新版面板点绿色 **Commit** 按钮提交暂存区；如果找不到输入提交说明的位置，直接用终端最稳妥。

提交成功后可确认：

```bash
git status
git log --oneline -3
```

## 7. 关联 GitHub 并第一次推送

### 7.1 添加远程仓库

```bash
git remote add origin https://github.com/你的GitHub用户名/team-miniprogram.git
git remote -v
```

`git remote -v` 应显示 `origin` 的 fetch 和 push 两行地址。  
如果提示 `remote origin already exists`，说明已经加过，改成正确地址即可：

```bash
git remote set-url origin https://github.com/你的GitHub用户名/team-miniprogram.git
```

在图形界面里：新版面板左下展开 **REMOTES**（或设置里的「远程」）添加，名称 `origin`，地址同上；旧版「版本管理」在设置里添加远程仓库。**命令和界面选一种即可，别重复添加。**

<a id="pat"></a>

### 7.2 准备 GitHub 令牌（Personal Access Token）

GitHub 早已不允许用网页登录密码来 `git push`，HTTPS 推送要用的「密码」是令牌。**每个组员生成自己的令牌，不要共用。**

1. GitHub 网页右上角头像 → **Settings**。
2. 左侧最下方 **Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**。
3. 填写：
   - Token name：随便起，如 `wechat-devtools-mp`；
   - Expiration：有效期，如 30 天或 90 天；
   - Repository access：**Only select repositories**，只选小组这个仓库；
   - Permissions → Repository permissions → **Contents：Read and write**（Metadata 会自动只读）。
4. 点 Generate，**立刻复制**生成的令牌（`github_pat_` 开头，只显示一次）。

令牌等同于密码：

- 不要发到群里、不要截图、不要写进代码或提交到仓库；
- 不要把令牌拼进远程地址（如 `https://令牌@github.com/...`），它会被明文保存在 `.git/config`；
- 泄露了就去 GitHub 删除该令牌并重新生成。

### 7.3 推送

终端（在开发者工具底部「终端」也行）：

```bash
git branch -M main
git push -u origin main
```

> 第一次提交完成后再执行 `git branch -M main` 安全无害：即使本地分支本来就叫 `master`，也会改名成 `main`；新建的空仓库可以直接这样推。

如果弹出浏览器让登录 GitHub，按提示授权即可；如果在终端提示输入：

```text
Username for 'https://github.com': 你的GitHub用户名
Password for 'https://...': 粘贴令牌（输入的密码不会显示）
```

> 注意：用户名填 **GitHub 用户名**；密码填**令牌**，不是 GitHub 登录密码。  
> 若在图形界面点推送或拉取时要求认证，旧版在「网络和认证」里配置，新版一般也会在推送时弹出输入框或浏览器登录。

推送成功后刷新 GitHub 仓库页面，应能看到 `project.config.json`、`miniprogram/` 等文件。检查 GitHub 上**没有** `project.private.config.json` 和 `node_modules/`。

## 8. 把组员加进来（两套权限都要加）

### 8.1 GitHub 仓库

1. 组长打开仓库 → **Settings → Collaborators**（新版可能叫 Collaborators and teams）。
2. **Add people**，输入组员的 GitHub 用户名或邮箱。
3. 权限选 **Write**，发送邀请。
4. 组员登录 GitHub 接受邀请。

### 8.2 微信公众平台后台

1. 组长登录小程序后台 →「成员管理」→ 添加成员。
2. 写代码的组员选 **开发者**，需要看后台数据/发布的按需分配，测试或老师选 **体验成员**。
3. 组员用微信确认邀请。

### 8.3 组员第一次拉代码

每个组员在**自己的电脑**上：

```powershell
# 先进入准备放项目的目录（CMD 用 cd /d，PowerShell 直接 cd）
cd D:\WeChatProjects

# 克隆（把地址换成小组仓库地址）
git clone https://github.com/你的用户名/team-miniprogram.git
```

> 克隆私有仓库时如果提示输入账号密码，同样填 **GitHub 用户名 + 令牌**（见 7.2 节）。

然后：

1. 配好自己的提交身份：

   ```bash
   cd team-miniprogram
   git config user.name "组员姓名"
   git config user.email "组员邮箱"
   ```

2. 打开微信开发者工具 → 「导入项目」→ 目录选**克隆出来的 `team-miniprogram` 文件夹**（能看到 `project.config.json` 的那层，不是 `miniprogram/` 子目录）。
3. AppID 使用 `project.config.json` 里小组的 AppID；若手动填写，填同一个 AppID。登录微信要用被加为**开发者**的号。
4. 打开「源代码管理 / 版本管理」，应能直接看到历史记录、分支、REMOTES，说明它识别到了 `.git`。
5. 验证：

   ```bash
   git status
   git remote -v
   git log --oneline -3
   ```

**不要用 GitHub 网页的「Download ZIP」作为日常工作副本**：ZIP 解压出来没有 `.git` 目录，无法直接拉取和推送。ZIP 只适合只想看代码、不参与提交的人。

组员第一次推送时同样需要生成**自己账号的** GitHub 令牌（第 7.2 节），不能共用组长的。

## 9. 首次配置完成检查表

- [ ] GitHub 仓库是 Private，能看到 `project.config.json`、`miniprogram/`、`.gitignore`
- [ ] GitHub 上**没有** `project.private.config.json`、`node_modules/`、任何令牌
- [ ] 开发者工具能正常编译、模拟器能显示
- [ ] 组长终端 `git status` 干净，`git remote -v` 指向小组仓库
- [ ] 每个组员都能 `git pull`、建分支、`git push` 到自己的功能分支
- [ ] 组员在 GitHub 上是 Collaborator，在微信后台是「开发者」
- [ ] 每个人知道：`git push` 是推代码到 GitHub，开发者工具「上传」是上传小程序版本，两件事不同

建议首次配置完后，每个人建一个自己的测试分支，随便改一处注释或文档，推送并在 GitHub 发起一次 PR，走通流程再开始正式开发。练习方法见 [03 团队协作规范与 PR 流程](./03-团队协作规范与PR流程.md)。
