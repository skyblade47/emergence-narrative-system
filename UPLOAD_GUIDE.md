# 🚀 上传到 GitHub 指南

## 前提条件

1. 已安装 Git
2. 拥有 GitHub 账号

---

## 步骤 1：创建 GitHub 仓库

1. 访问 [GitHub New Repository](https://github.com/new)
2. **Repository name**: `emergence-narrative-system`
3. **Description**: 涌现叙事系统 - AI 驱动的交互式叙事创作平台
4. **Visibility**: 选择 Public 或 Private
5. **不要勾选** "Initialize this repository with a README"
6. 点击 **Create repository**

---

## 步骤 2：推送代码

打开命令提示符（CMD 或 PowerShell），执行以下命令：

```bash
# 进入项目目录
cd "d:\OneDrive\项目\涌现叙事系统"

# 添加远程仓库（替换为您的仓库地址）
git remote add origin https://github.com/YOUR_USERNAME/emergence-narrative-system.git

# 重命名主分支
git branch -M main

# 推送代码
git push -u origin main
```

**注意**：将 `YOUR_USERNAME` 替换为您的 GitHub 用户名

---

## 步骤 3：验证上传

1. 访问您的仓库：`https://github.com/YOUR_USERNAME/emergence-narrative-system`
2. 确认所有文件已上传成功

---

## 步骤 4：启用 GitHub Actions（可选）

仓库中已包含 `.github/workflows/build.yml` 配置文件，启用步骤：

1. 进入仓库 → **Actions** 标签
2. 点击 **I understand my workflows, go ahead and enable them**
3. 等待自动构建完成

---

## 步骤 5：设置 Secrets（如需发布）

如需自动发布构建产物，需要配置：

1. 进入仓库 → **Settings** → **Secrets and variables** → **Actions**
2. 添加以下 Secrets：
   - `GH_TOKEN` - GitHub Personal Access Token（需要 repo 和 workflow 权限）

---

## 📁 上传的文件结构

```
emergence-narrative-system/
├── .github/
│   └── workflows/
│       └── build.yml          # CI/CD 工作流
├── src/
│   ├── main/                  # Electron 主进程
│   ├── preload/               # 预加载脚本
│   ├── renderer/              # React 渲染进程
│   └── shared/                # 共享类型
├── 设计文档/                  # 完整设计文档（7个文件）
├── README.md                  # 项目说明
├── ROADMAP.md                 # 开发路线图
├── UPLOAD_GUIDE.md            # 上传指南（本文件）
└── package.json               # 依赖配置
```

---

## 🔧 常见问题

### Q: 推送失败提示权限问题
**A**: 确保您已登录 GitHub。可以使用：
```bash
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"
```
或者使用 SSH 密钥认证。

### Q: 中文文件名显示乱码
**A**: 这是正常现象，Git 会正确处理中文文件名。

### Q: 如何更新代码？
**A**: 使用标准 Git 流程：
```bash
git add -A
git commit -m "描述您的更改"
git push origin main
```

---

## 📞 完成后

上传成功后，您可以：
- 分享仓库链接给团队成员
- 开启 GitHub Pages（如需预览）
- 设置项目看板管理开发进度