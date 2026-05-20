# svg-pipeline

SVG 图标工程化流水线 — 清洗 Figma 导出的脏 SVG，生成 React/Vue 组件。

## 安装

```bash
cd svg-pipeline
pnpm install
pnpm build
```

全局安装（可选）：

```bash
npm link
```

## 使用

```bash
# 清洗 SVG（默认输出纯 SVG）
svg-pipeline ./icons -o ./output

# 生成 React TSX 组件
svg-pipeline ./icons -o ./output --react

# 生成 Vue SFC 组件
svg-pipeline ./icons -o ./output --vue

# 强制单色（所有颜色 → currentColor）
svg-pipeline ./icons -o ./output --react --mono

# 预览不写文件
svg-pipeline ./icons -o ./output --react --dry-run --verbose

# 自定义前缀和尺寸
svg-pipeline ./icons -o ./output --react --prefix Svg --size 20
```

## CLI 参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `<input>` | SVG 文件目录 | 必填 |
| `-o, --output <dir>` | 输出目录 | `./output` |
| `--react` | 生成 React TSX 组件 | - |
| `--vue` | 生成 Vue SFC 组件 | - |
| `--svg` | 输出清洗后的纯 SVG | 默认 |
| `--prefix <str>` | 组件名前缀 | `Icon` |
| `--size <n>` | 默认尺寸 (px) | `24` |
| `--mono` | 所有 fill/stroke → currentColor | `false` |
| `--keep-colors` | 保留原始颜色不做替换 | `false` |
| `--viewbox <str>` | 强制 viewBox（如 `"0 0 24 24"`） | 自动 |
| `--dry-run` | 预览模式，不写文件 | `false` |
| `--verbose` | 详细日志 | `false` |

## 配置文件

项目根目录放 `.svgpipelinerc.json`：

```json
{
  "prefix": "Icon",
  "size": 24,
  "mono": true,
  "format": "react"
}
```

CLI 参数优先级高于配置文件。

## 清洗规则

1. 移除 `<metadata>`, `<title>`, `<desc>`, XML 注释
2. 移除 Figma/Sketch/Inkscape 专属属性（`data-name`, `sketch:type`, `serif:id` 等）
3. 移除空 `<defs>`，保留有内容的（渐变、clipPath）
4. 移除未被引用的 `id`（Figma 图层 ID），保留 `url()` 引用的
5. 展开冗余的单子元素 `<g>` 包裹
6. 颜色归一化：黑色系 → `currentColor`（`--mono` 模式替换所有颜色）
7. 移除 `width`/`height`，保留/推导 `viewBox`
8. 清理多余的 xmlns 声明

## 输出结构

```
output/
├── icons/
│   ├── IconArrowLeft.tsx   (.vue / .svg)
│   ├── IconHomeFilled.tsx
│   └── ...
├── index.ts                (barrel exports, react/vue 模式)
└── types.ts                (共享类型)
```

## 测试

```bash
pnpm test
```

测试样本在 `test/fixtures/`，包含典型的 Figma 脏 SVG（带 metadata、hardcoded 颜色、渐变、clipPath）。

## 技术栈

- TypeScript (strict)
- cheerio — SVG DOM 操作
- commander — CLI
- chalk — 彩色输出
- fast-glob — 文件扫描
- vitest — 测试
