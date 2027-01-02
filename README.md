> **建议先安装 [GBY-Plugin Shelf 插件快捷栏](https://github.com/22646998/GBY-Plugin-Shelf/releases/latest)**，方便在 Sketch 画布右侧快速打开和切换已安装的插件。本插件也可单独使用。

# GBY-Thiings · 3D 图标库

用中文或英文搜索，把图标拖入画布。

**[下载 GBY-Thiings v0.1.5（ZIP）](https://github.com/22646998/GBY-Thiings/releases/download/v0.1.5/GBY-Thiings-0.1.5.zip)**　·　适用于 macOS 上的 Sketch

![GBY-Thiings v0.1.5 · 3D 图标库面板与示例](preview.png)

**支持二次编辑。** 插入后可以在 Sketch 中移动、缩放或替换图片图层。Thiings 提供的是渲染好的位图，无法直接编辑图中的三维模型或矢量路径。

## 安装

1. 下载上方的 ZIP 文件并解压。
2. 双击 `GBY-Thiings.sketchplugin`，在 Sketch 中确认安装。
3. 打开 Sketch 的「插件」菜单，选择「GBY-Thiings」中的「3D 图标库」。

选择「插件 → GBY-Thiings → 关闭面板」可关闭这个插件的面板。双箭头可收起面板，其他插件和设计稿保持打开。

## 版本更新

从 v0.1.5 起，Sketch 会根据[版本信息](appcast.json)检查更新，并在有新版时提示安装。使用早期版本的用户，请先手动安装一次本页的 ZIP。

## 使用

1. 首次打开时联网载入 Thiings 目录，用中英文搜索，或按分类浏览。
2. 选择图标和尺寸，点击插入或把图标拖到画布。
3. 浏览过的缩略图保存在本机，可在「已缓存」中离线查看。插入原图时需要联网。

## 资源说明

本插件通过 [Thiings](https://www.thiings.co/things) 的在线目录提供搜索。安装包不含 Thiings 图标库和本机浏览缓存。预览中的图标来自 Thiings，使用前请阅读 [Thiings 使用条款](https://www.thiings.co/terms)。界面和本地化资源的来源见 [Kubai](Kubai-LICENSE.txt) 与 [本地化声明](Localization-LICENSE.txt)。

## 从源码构建

插件源码可二次编辑。修改后可自行重新打包。

[main.js](main.js) 负责与 Sketch 通信，[panel.html](panel.html) 是插件界面，[manifest.json](manifest.json) 定义菜单和命令。

下载完整仓库后，在仓库目录下运行以下命令。构建脚本只使用 Python 3 标准库。

```sh
python3 build.py
```

生成的安装包位于 `dist/GBY-Thiings-0.1.5.zip`。

构建时还会生成 dist/appcast.json。发布新版时，先将 ZIP 上传到对应的 GitHub Release，再用构建生成的 JSON 更新仓库根目录的 appcast.json。如果在自己的仓库发布，请同时修改 manifest.json 中的 homepage 和 appcast 地址。
