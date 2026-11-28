# OfoxAI 模型广场 Logo

从 <https://ofox.ai/zh/models> 页面自带的图标集中提取的品牌 / 厂商 / 模型 Logo（SVG），抓取时间 2026-11-16。

## 目录结构

```
public/model-logos/
├── color/            # 彩色版本（23 个，保留原始渐变与多色）
├── mono/             # 单色版本（30 个，使用 currentColor）
├── manifest.json     # 品牌清单、变体路径、模型/厂商映射
├── preview.png       # 全部 Logo 预览图
└── README.md
```

- 所有文件均为 `24 × 24` viewBox 的标准 SVG。
- 共 **30 个品牌 / 53 个文件**；页面列表当前展示 **176 个模型、15 个模型厂商**。
- `color/` 适合直接作为图片展示；`mono/` 适合内联并跟随文字颜色（例如深色模式）。

## 品牌清单

| 品牌 | 类型 | color | mono | 页面列表在用 |
| --- | --- | --- | --- | --- |
| Alibaba Cloud Bailian | 厂商 | ✅ | ✅ | 是 · 2 个模型 |
| ByteDance | 厂商 | ✅ | ✅ | 是 · 1 个模型 |
| Claude | 产品 | ✅ | ✅ | 是 · 11 个模型 |
| DeepSeek | 厂商 | ✅ | ✅ | 是 · 7 个模型 |
| Doubao | 产品 | ✅ | ✅ | 是 · 17 个模型 |
| Gemini | 产品 | ✅ | ✅ | 是 · 28 个模型 |
| Grok | 产品 | — | ✅ | 是 · 6 个模型 |
| Jimeng | 产品 | ✅ | ✅ | 是 · 3 个模型 |
| Microsoft Azure | 厂商 | ✅ | ✅ | 是 · 3 个模型 |
| MiniMax | 厂商 | ✅ | ✅ | 是 · 11 个模型 |
| Moonshot AI | 厂商 | — | ✅ | 是 · 6 个模型 |
| OpenAI | 厂商 | — | ✅ | 是 · 37 个模型 |
| Qwen | 产品 | ✅ | ✅ | 是 · 32 个模型 |
| Zhipu AI | 厂商 | ✅ | ✅ | 是 · 12 个模型 |
| Alibaba Cloud | 厂商 | ✅ | ✅ | 否 |
| Amazon Bedrock | 厂商 | ✅ | ✅ | 否 |
| Anthropic | 厂商 | — | ✅ | 否 |
| ElevenLabs | 厂商 | — | ✅ | 否 |
| Google | 厂商 | ✅ | ✅ | 否 |
| Google Cloud | 厂商 | ✅ | ✅ | 否 |
| Hailuo | 产品 | ✅ | ✅ | 否 |
| Jina | 厂商 | — | ✅ | 否 |
| Kimi | 产品 | ✅ | ✅ | 否 |
| Kling | 产品 | ✅ | ✅ | 否 |
| Meta | 厂商 | ✅ | ✅ | 否 |
| Novita | 厂商 | ✅ | ✅ | 否 |
| Sora | 产品 | ✅ | ✅ | 否 |
| Vertex AI | 厂商 | ✅ | ✅ | 否 |
| Volcengine | 厂商 | ✅ | ✅ | 否 |
| xAI | 厂商 | — | ✅ | 否 |

![Logo 预览](./preview.png)

> 页面列表实际直接使用的是其中 14 个（OpenAI、Qwen、Gemini、Claude、Doubao、Zhipu、MiniMax、DeepSeek、Moonshot、Grok、Azure、Bailian、Jimeng、ByteDance）。其余来自同一页面的完整图标集，可在厂商筛选、模型详情等场景复用。

## 用法

```tsx
import Image from "next/image";

<Image src="/model-logos/color/Gemini.svg" width={24} height={24} alt="Gemini" />
```

单色 Logo 内联使用时可继承 `color`：

```tsx
<span className="text-zinc-500">
  <Image src="/model-logos/mono/OpenAI.svg" width={24} height={24} alt="" />
</span>
```

直接用 `<img>` 引用 `mono/` 时，`currentColor` 会解析为黑色；如需跟随主题，建议内联 SVG，或用 CSS `mask-image`：

```css
.logo-mono {
  mask: url("/model-logos/mono/OpenAI.svg") center / contain no-repeat;
  background: currentColor;
}
```

## 说明

- 数据来源：OfoxAI 模型广场页面的内联 SVG 图标（`lobe-icons` 图标集）。
- `manifest.json` 中的 `models` 字段记录了 176 个模型页面路径与其图标 ID 的对应关系。
- Logo 商标归各厂商所有，此处仅用于产品内的模型标识展示。
