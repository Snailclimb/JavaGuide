# JavaGuide 项目约定

## AI 文章与实战教程

编写或更新 `docs/ai/` 下的文章时，按[实战教程与 JavaGuide AI 互相补充](../../Notes/阅读写作/写作模板和通用规范/实战项目教程文章模板.md#实战教程与-javaguide-ai-互相补充)核对相关知识点、案例和配图。

## 绘图规范

配图前先读[技术文章绘图规范](../../Notes/阅读写作/写作模板和通用规范/技术文章绘图规范.md)。以下是 JavaGuide 的项目约定。

### 查找可复用的配图

**先查[AI 配图清单](TODO/AI配图链接整理.md)和[非 AI 配图清单](TODO/非AI配图链接整理.md)**。两份清单都没有合适的图时，通用概念图再查共用规范中的通用配图库。已有配图符合正文就沿用原链接，无须重新上传。

### 选择绘图风格

本仓库的 GPT 插画**默认使用书架手绘**（`bookshelf-handdrawn`），基础知识和面试题也遵循这一约定。画风选择以本节为准，当次明确指定的画风或要求沿用的系列母版优先。表现完整场景时也可用纯白或暖白底。

当读者主要需要辨析相近概念、看清组成层级或区分组件职责，且用分栏、分层或对齐能讲得更清楚时，可选用**概念手绘**（`concept-handdrawn`），无需强行举例。

选定画风后，按[共用母版规则](../../Notes/阅读写作/写作模板和通用规范/技术文章绘图规范.md#手绘插画的默认母版)使用书架手绘六图合集或概念手绘七图合集。单图按需参考构图。

需要可编辑的技术图时，可参考[大模型网关的 draw.io 源文件](docs/ai/system-design/llm-gateway.drawio)和 Go 系列的横版 SVG，如[数组赋值与切片](docs/go/images/array-slice-assignment.svg)、[切片扩容](docs/go/images/slice-growth.svg)和[读写锁的等待顺序](docs/go/images/rwmutex-writer.svg)。

### 按信息量确定正文配图的显示尺寸

按[共用尺寸表](../../Notes/阅读写作/写作模板和通用规范/技术文章绘图规范.md#按信息量确定正文配图的显示尺寸)选择图宽。VuePress 在以下范围内按 3∶2 手绘图的默认尺寸预留空间，只需登记例外。

- **Go 系列**包括 `docs/go/` 直属文章。图片取自 `https://oss.javaguide.cn/github/javaguide/go/`，截图用 `screenshot-` 前缀。
- **全栈系列**包括 `docs/full-stack/` 直属文章和[全栈学习路线](docs/roadmap/full-stack-roadmap.md)。图片取自对应的 `full-stack/` 或 `roadmap/` 栏目，[前后端交互面试题](docs/full-stack/frontend-backend-interaction-interview-questions.md)沿用 `interview-preparation/` 下的 OSS 图片。截图前缀为 `console-`、`network-`、`performance-` 或 `screenshot-`。

自动规则只匹配对应 OSS 栏目目录直属的 WebP，排除上述截图前缀。它按路径和文件名识别，无法检测原图比例。**信息密集、比例不同于 3∶2 或需要单独指定尺寸的图**，在 [articleImageSizes.ts](docs/.vuepress/articleImageSizes.ts) 中按文章路径（相对于 `docs/`）和图片文件名（含扩展名）登记 `[显示宽度, 等比高度]`。高度按 `显示宽度 × 原图高度 ÷ 原图宽度` 四舍五入。换图或改名时核对文件名和比例。

手写宽度或高度会跳过统一配置。单图配置优先于系列默认值，未匹配的图片沿用主题样式。

### 资源目录与上传

- **JavaGuide 配图上传到 OSS 时，统一放在 `github/javaguide/` 下的对应栏目目录，禁止上传到 `projects/shared/`。** 可跨文章复用的 GPT 插画也遵循此规则。上传路径以本节为准，优先于共用绘图规范和绘图技能的默认设置。复用已有配图时仍沿用原链接。
- **Go 系列**的本地配图和配套源文件统一放在 `docs/go/images/`，不按文章分组。正文用 `./images/文件名` 引用。其他系列沿用原目录，新建时可用文章旁的 `images/<文章名>/`。文件名用小写英文和连字符。
- **WebP 压缩上传到 OSS 后逐张验证公网链接。** 确认能下载并正常显示对应图片，再替换正文和仓库内其他引用。确认没有遗漏的本地引用后，删除本仓库内对应的原图和压缩副本。上传或验证失败时，保留本地文件和引用。通用配图库的归档原图不在清理范围内。
- **新绘或从 draw.io 导出的 SVG 只保存在仓库内**，用相对路径引用，不上传到 OSS 或其他图床。复用清单中的已有 SVG 时沿用原链接。
