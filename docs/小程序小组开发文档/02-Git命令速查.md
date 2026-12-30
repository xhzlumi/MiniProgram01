# 02 Git 命令速查

> 在**项目根目录**（有 `.git` 和 `project.config.json` 的那层）执行。  
> `<...>` 是需要替换的内容；尖括号不要原样输入。例如 `git switch -c feature/home`。

## 0. 先理解四个位置

```text
工作区（你正在编辑的文件）
   │  git add
   ▼
暂存区（下次提交要包含的改动）
   │  git commit
   ▼
本地仓库（.git 目录，本机的提交历史）
   │  git push
   ▼
远程仓库（GitHub 上的 origin）

别人推送的更新：git fetch 取回 → git pull = fetch + merge 合入当前分支
```

- **commit**：在本地拍一个“版本快照”，不需要联网；
- **push**：把本地的新提交上传到 GitHub；
- **pull**：把 GitHub 上的新提交拉回并合入当前分支。

### `git status --short` 怎么读

两列字母：第一列是暂存区状态，第二列是工作区状态。

| 输出 | 含义 |
|---|---|
| `?? 新文件` | 未跟踪（还没 add） |
| `A  .gitignore` | 新文件已加入暂存区 |
| `M  文件` | 已修改并已暂存 |
| ` M 文件` | 已修改，还没暂存 |
| `MM 文件` | 暂存后又有新修改 |
| `D  文件` | 已暂存删除 |
| `R  旧 -> 新` | 重命名已暂存 |
| `UU 文件` | 合并冲突，双方都改了，需要手动解决 |

## 1. 安装与一次性配置

```bash
git --version                         # 有版本号说明已安装

git config --global user.name "张三"
git config --global user.email "zhangsan@example.com"
git config --global init.defaultBranch main
```

- `--global` 对这台电脑的所有仓库生效；**不加**只对当前仓库生效（共用电脑时建议不加）。
- 这里的名字/邮箱只是提交记录里的作者，不是 GitHub 登录账号。
- 检查配置：

  ```bash
  git config --list --show-origin
  ```

可选别名（不配置也不影响）：

```bash
git config --global alias.st status
git config --global alias.lg "log --oneline --graph --decorate --all"
```

## 2. 仓库与远程

```bash
git init                              # 把当前文件夹变成 Git 仓库
git init -b main                      # 新版本 Git 可直接指定初始分支

git clone <仓库HTTPS地址>              # 克隆到当前目录下的同名文件夹
git clone <仓库HTTPS地址> <文件夹名>    # 克隆到指定文件夹名

git remote -v                         # 查看远程仓库地址
git remote add origin <仓库HTTPS地址>  # 首次关联远程
git remote set-url origin <新地址>     # origin 已存在时改地址
```

约定：远程仓库名字用 `origin`，主分支用 `main`。  
如果自己仓库初始分支叫 `master`，可在第一次推送前改成 `main`：

```bash
git branch -M main
```

## 3. 每天最常用的命令

```bash
git status                            # 完整状态
git status --short                    # 简短状态

git pull                              # 拉取远程最新代码并合并（开工前做）

git diff                              # 看还没暂存的修改
git diff --staged                     # 看已暂存的修改

git add <文件>                         # 暂存指定文件
git add .                             # 暂存当前目录下所有改动（在仓库根目录执行）
git add -A                            # 暂存整个仓库的所有改动

git commit -m "feat(home): 完成首页列表"   # 提交暂存区

git push                              # 推送当前分支（需先设置过上游）
git push -u origin <分支名>            # 首次推送某个分支，同时记住上游

git log --oneline --graph --decorate -10   # 最近 10 条提交的简图
git log --oneline --all              # 所有分支的提交
git show <提交ID>                      # 看某次提交改了什么
git log --oneline -- <文件路径>        # 看某个文件的提交历史
```

要点：

- `git add .` 不会把被 `.gitignore` 忽略的文件加进去，但**没被忽略的私有文件会被加进去**；提交前用 `git status --short` 检查。
- 每次提交只做一件事，说明写清楚；不要用 `update`、`111`、`final` 这种标题。
- `git pull` 前最好先提交或暂存手头修改，否则可能提示本地修改会被覆盖（见 [04](./04-常见问题与排错.md)）。

## 4. 分支

### 4.1 查看、切换、新建

```bash
git branch                            # 本地分支，* 开头的是当前分支
git branch -a                         # 包含远程分支
git branch -vv                        # 看每个分支跟踪的远程分支
git branch --show-current             # 当前分支名

git switch main                       # 切到 main
git switch -c feature/home            # 新建并切换到 feature/home
```

老版本 Git 没有 `switch`，用等价写法：

```bash
git checkout main
git checkout -b feature/home
```

### 4.2 推送分支、删除分支

```bash
git push -u origin feature/home       # 第一次推送这个分支
git push                              # 以后直接推

# 合并后清理（先切回 main）
git branch -d feature/home            # 删除本地已合并分支
git branch -D feature/home            # 强制删除本地分支（未合并时慎用）
git push origin --delete feature/home # 删除远程分支（GitHub 合并页也可点删除）
```

### 4.3 合并

```bash
git switch main
git pull
git merge feature/home                # 把 feature/home 合入当前分支 main
git push
```

**小组的日常合并请在 GitHub 网页上用 Pull Request 完成**（见 [03](./03-团队协作规范与PR流程.md)）。本节命令主要用于本地解决冲突或特殊情况。

### 4.4 其他分支操作

```bash
git branch -m 新名字                   # 改当前分支名
git branch -m 旧名字 新名字            # 改指定分支名
git fetch --prune                     # 取回远程更新并清理已删除的远程分支引用
```

如果 GitHub 上合并了 PR，但本地 `git branch -d` 说“未完全合并”，先 `git switch main` 再 `git pull`，然后重试删除；若使用 Squash 合并可能仍提示，确认无误后可 `git branch -D`。

<a id="undo"></a>

## 5. 撤销与恢复

> 先判断：改动**有没有 add**、**有没有 commit**、**有没有 push**。已 push 的共享分支优先用 `revert`，不要 `reset` + 强推。

| 场景 | 命令 | 说明 |
|---|---|---|
| 文件改乱了，还没 `git add`，想恢复成上次提交的样子 | `git restore <文件>` | 老版本：`git checkout -- <文件>`；**未保存的修改会丢失** |
| 已经 `git add`，想撤出暂存区 | `git restore --staged <文件>` | 老版本：`git reset HEAD -- <文件>`；文件内容不变 |
| 提交说明写错 / 漏了一个文件，且**还没 push** | `git add <漏的文件>` 后 `git commit --amend -m "新说明"` | 会改写最近一次提交；已 push 的共享分支不要用 |
| 想撤销最近一次提交，但修改保留在暂存区（**还没 push**） | `git reset --soft HEAD~1` | 只移动本地分支指针；之后可重新提交 |
| 想撤销最近一次提交，修改退回工作区（**还没 push**） | `git reset HEAD~1` | 默认 `--mixed`；修改仍在文件里 |
| 已经 push 的提交要撤销 | `git revert <提交ID>`，然后 `git push` | 生成一条反向的新提交，安全，不改历史 |
| 只想撤销某一次提交对某个文件的修改 | `git restore --source=<提交ID>^ -- <文件>` | 然后用 `git diff --staged` 确认，再提交 |
| 把某个文件恢复成某次提交时的内容 | `git restore --source=<提交ID> -- <文件>` | 同样记得确认并提交 |
| 被删掉的分支/提交想找回 | `git reflog` 找到哈希，`git switch -c rescue <哈希>` | 误操作后的“后悔药” |
| 文件已经被跟踪，但想加入忽略并从 Git 移除 | `git rm --cached <文件>` 后提交 | 本机文件保留；目录加 `-r`，如 `git rm -r --cached node_modules` |
| Git 文件改名/移动 | `git mv 旧路径 新路径` | 等价于手动移动后 `git add` |
| 检查某文件为什么被忽略 | `git check-ignore -v <文件>` | 会显示匹配的 `.gitignore` 规则 |

> 如果仓库还**没有任何提交**（刚 `git init` 完），`git restore --staged` / `git reset HEAD` 可能因为找不到 `HEAD` 而失败。这时把新增文件移出暂存区用 `git rm --cached <文件>`，本机文件仍保留。

### 临时保存手头工作：stash

```bash
git stash push -m "写到一半的购物车"     # 把未提交的修改收到一边
git stash list                        # 查看保存列表
git stash pop                         # 恢复最近一份，并删除这条 stash
git stash apply                       # 恢复但不删除
git stash drop                        # 丢弃最近一份 stash
```

## 6. 冲突怎么解决

冲突通常发生在 `git pull`、`git merge` 或 PR 页面提示冲突时。冲突文件里会出现标记：

```text
<<<<<<< HEAD
当前分支（比如 main）里的内容
=======
要合并进来的分支（比如 feature/home）里的内容
>>>>>>> feature/home
```

处理步骤：

```bash
git status                        # 看哪些文件是 both modified

# 1. 打开冲突文件，和对应组员确认要保留的写法，删掉三行标记和不要的内容
# 2. 在开发者工具里重新编译、测试

git add <已解决的文件>             # 标记冲突已解决
git status                        # 确认没有冲突文件

# 如果当前是 merge：
git commit -m "merge: 解决与 main 的冲突"

# 如果当前是 rebase：
git rebase --continue
```

想放弃这次合并、回到合并前：

```bash
git merge --abort                 # merge 冲突时
git rebase --abort                # rebase 冲突时
```

- 不要保留 `<<<<<<<`、`=======`、`>>>>>>>` 这些行，也不要把冲突状态推上去。
- 不要不看内容就选「Accept Current / Accept Incoming」，否则可能把别人的功能删掉。
- 详细流程见 [03 的冲突处理](./03-团队协作规范与PR流程.md#冲突处理)。

## 7. 命名规范

### 7.1 分支名

全小写英文 + 连字符或斜杠，不用中文、空格；见名知意；一个分支只做一件事。

| 类型 | 格式 | 示例 |
|---|---|---|
| 主分支 | `main` | `main` |
| 新功能 | `feature/<简述>` | `feature/home-page`、`feature/cart` |
| 修 Bug | `fix/<简述>` | `fix/order-total`、`fix/login-crash` |
| 文档 | `docs/<简述>` | `docs/readme` |
| 重构 | `refactor/<简述>` | `refactor/utils` |
| 样式/格式 | `style/<简述>` | `style/index-wxss` |
| 杂项（依赖、配置、构建） | `chore/<简述>` | `chore/update-deps` |

不推荐：`test`、`my-branch`、`new`、`最终版`、`feature/home page`。合并后及时删除已合并的远程分支。

<a id="commit-message"></a>

### 7.2 提交说明（Commit Message）

格式：`类型(范围): 简短说明`

- 范围可以省略，如 `docs: 补充组员接入步骤`；
- 类型小写，冒号用英文冒号，冒号后加一个空格；
- 简述用中文或英文都行，全组统一即可；不超过约 50 个字，结尾不加句号；
- 一次提交只做一件事；不写“update”“修改”“111”“final”这类无意义说明。

| 类型 | 含义 | 示例 |
|---|---|---|
| `feat` | 新功能 | `feat(index): 首页增加计数器按钮` |
| `fix` | 修复 bug | `fix(order): 修复总价计算错误` |
| `docs` | 只改文档 | `docs(readme): 补充组员拉取步骤` |
| `style` | 只改格式（空格、分号、缩进等），不影响功能 | `style(index): 统一 wxss 缩进` |
| `refactor` | 重构，不是新功能也不是修 bug | `refactor(utils): 抽取日期格式化函数` |
| `perf` | 性能优化 | `perf(list): 减少 setData 次数` |
| `test` | 增加或修改测试 | `test(utils): 补充日期函数测试` |
| `build` | 构建系统或依赖变化（npm、tsconfig 等） | `build: 升级 TypeScript 版本` |
| `chore` | 其他杂项，不影响业务代码 | `chore: 更新 .gitignore` |
| `revert` | 回退某次提交 | `revert: 回退首页轮播改动` |

需要解释原因时，写正文（标题和正文之间空一行）：

```bash
git commit -m "fix(order): 修复总价计算错误" -m "满减金额重复计算，改为只在最后一步扣减。"
```

**Pull Request 标题也按同样格式写**；大改动在描述里写清楚“做了什么、为什么、怎么测试的”。

### 7.3 文件与页面命名（顺带统一）

- 文件名用小写英文和连字符，不用中文、空格；如 `pages/order-list/order-list`；
- 一个页面保持同名的四个文件（`.wxml/.wxss/.ts/.json`）放在同一目录；
- 公共组件/工具放 `components/`、`utils/`，不要复制粘贴多份；
- 不把图片、大视频、打包产物乱放到源码目录里，仓库有 100MB 单文件上限。

## 8. 每天真正要记的其实就这几条

```bash
git pull                              # 开工先拉最新
git switch -c feature/xxx             # 开功能分支
git status --short                    # 看改了什么、暂存了什么
git add .                             # 暂存（在仓库根目录）
git commit -m "feat(xxx): 做了什么"    # 本地提交
git push -u origin feature/xxx        # 首次推送；以后 git push
```

合并后：

```bash
git switch main
git pull
```

**两条不要碰的命令：**

1. `git reset --hard`：会直接丢掉工作区未提交的修改，且无法从普通操作恢复；
2. `git push --force`（或 `-f`）：会覆盖远程历史，可能在别人不知情时抹掉提交。确实需要强推自己的功能分支时，用 `git push --force-with-lease`，并先和组员确认；**永远不强推 `main`**。
