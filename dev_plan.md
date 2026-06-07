# Hermes Desktop — Lobe UI 视觉迁移计划

> **目标**：将 `src/components/ui/` 下使用频率最高的视觉原子（button / input / select / dialog / dropdown-menu / tooltip / switch 等）从自建 shadcn 风格替换为 `@lobehub/ui`，其它业务代码与 i18n 体系 0 改动。
>
> **范围**：混合策略（hybrid）— 保留现有 Tailwind v4 + 已有 32 个 UI 组件文件，**只替换使用频次 ≥ 3 的视觉原子**。
> **不替换**：`codicon`（图标）、`braille-spinner`（无障碍）、`fade-text`、`disclosure-caret`、`text-tab`、内部 `control.ts` 等专用组件。
>
> **保留不动的 AI 渲染链**：`streamdown + shiki + katex + react-shiki`（2026 年 AI 输出渲染天花板，本次不动）。

---

## 0. 数据基线（来自 `codegraph`）

```
CodeGraph Index: 29,371 files / 206,602 nodes / 115 React components
src/components/ui/ 文件数: 32
业务 .tsx 文件数:        152（含 35,625 行 LOC）
已装的相关依赖:
  - @assistant-ui/react              ^0.12.28
  - @assistant-ui/react-streamdown   ^0.1.11
  - streamdown                       ^2.5.0
  - react-shiki / shiki              ^0.9.3 / ^4.0.2
  - katex / remark-math              ^0.16.45 / ^6.0.0
  - @radix-ui/react-slot             ^1.2.4
  - class-variance-authority
  - tailwind-merge / clsx
```

UI 原子使用频次（按 import 次数降序，剔除 ui/ 自身）：

| 组件 | 引用文件数 | 优先级 |
|---|---|---|
| `button` | 41 | **P0** |
| `input` | 14 | **P0** |
| `dialog` | 10 | **P0** |
| `dropdown-menu` | 9 | **P0** |
| `copy-button` | 8 | **P0** |
| `textarea` | 5 | **P1** |
| `switch` | 5 | **P1** |
| `badge` | 5 | **P1** |
| `loader` | 4 | P2 |
| `search-field` | 4 | P2 |
| `segmented-control` | 3 | P2 |
| `select` | 3 | **P0**（用户重点点名） |
| `error-state` | 2 | P3 |
| `skeleton` | 2 | P3 |
| `text-tab` | 2 | P3 |
| `kbd` | 1 | P3 |
| `alert` | 1 | P3 |
| `checkbox` | 1 | P3 |
| `context-menu` | 1 | P3 |
| `command` | 1 | P3 |
| `pagination` | 1 | P3 |
| `tooltip` | 0 | **新增**（用户点名，引入新原语） |
| `popover` / `sheet` / `tabs` / `scroll-area` / `separator` / `sidebar` | 0–2 | 不动 |

> 注：`codicon` 引用 25 次但属于图标集，**不纳入迁移**。

---

## 1. 迁移策略

### 1.1 总体策略：Hybrid（保持 shadcn 不动，只换"皮肤"）

```
src/components/ui/*.tsx
   └─ 内部分两种实现：
      ① 保留实现 → 重新导出 Lobe UI 包装
      ② 内部替换 → 直接 from '@lobehub/ui'
```

业务侧 152 个 `.tsx` 文件**不需要改 import**：
- 大部分 `import { Button } from '@/components/ui/button'` 继续可用，组件文件内部换成 Lobe UI
- 这样未来想回退到原 shadcn 实现，只需改组件文件 1 行即可

### 1.2 包装契约

为保证"业务侧零改动"，`src/components/ui/button.tsx` 必须保持：

```tsx
// 入口签名不能变
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
          VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(...)
```

Lobe UI 的 `Button` 没有 `asChild`，需要：
- 把 `asChild` 转成 Lobe UI 的 `<ActionIcon>` 包装或自定义 Slot
- 保留所有 `variant` / `size` 字符串（'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'text' | 'textStrong' / 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg' | 'icon-titlebar'），用映射表转 Lobe UI 的 `type` / `size`

### 1.3 主题迁移

Lobe UI 用 `antd-style`（CSS-in-JS），不直接读 Tailwind 变量。
**对接方式**：

```ts
// src/theme/lobe-theme.ts
import { LobeUIProvider, lobeTokens } from '@lobehub/ui'

// 把现有的 CSS 变量（--ui-*、--background、--primary、...）转成 Lobe UI 的 token
export const hermesTheme = lobeTokens({
  primary: 'var(--primary)',
  bgBase: 'var(--background)',
  textBase: 'var(--foreground)',
  // ... 见 §3
})
```

需要在 `src/app/desktop-controller.tsx` 顶层包一层 `<LobeUIProvider theme={hermesTheme}>`。

---

## 2. 阶段划分（4 个 Phase，可逐个交付给后续 Agent）

### Phase 1 — 环境接入（1 天）

**目标**：装包、跑通 Theme Provider、确认与 Tailwind 共存。

| Task | 验收 |
|---|---|
| 1.1 安装 `@lobehub/ui` 与必需 peer 依赖 | `npm ls @lobehub/ui` 通过 |
| 1.2 写 `src/theme/lobe-theme.ts`（CSS 变量 → Lobe token 映射） | 文件存在、TS 编译通过 |
| 1.3 在 `desktop-controller.tsx` 顶层加 `<LobeUIProvider theme={hermesTheme}>` | 启动后控制台无主题报错 |
| 1.4 新建 `src/app/__dev__/lobe-smoke.tsx`（路由 dev-only） | 访问 `/__dev__/lobe-smoke` 看到 Lobe 按钮、输入框、Dialog 实例 |
| 1.5 验证：现有 152 个业务文件 0 改动，控制台无新增 warning | `npm run dev` 启动成功 |

> 风险点：Lobe UI 自带 `antd-style`，体积会 +1.5 MB。需在 `vite.config.ts` 监控 `chunk size warning`，必要时拆 chunk。

---

### Phase 2 — 核心 5 原子替换（2–3 天）

**目标**：`button` / `input` / `dialog` / `dropdown-menu` / `select`（5 个组件，覆盖 77 个 import 位点）从 shadcn 切到 Lobe UI，**业务侧 0 改动**。

| Task | 组件 | 引用数 | 关键风险 |
|---|---|---|---|
| 2.1 | `button.tsx` | 41 | `asChild` / 9 个 size / 8 个 variant 全保留 |
| 2.2 | `input.tsx` | 14 | `startAdornment` / `endAdornment` 现有插槽需映射 |
| 2.3 | `dialog.tsx` | 10 | `Dialog.Title / Description / Footer` 子组件名一致，无需改 |
| 2.4 | `dropdown-menu.tsx` | 9 | `DropdownMenu.Item / Group / Sub` 嵌套子项需测试 |
| 2.5 | `select.tsx` | 3 | Lobe UI 的 `Select` API 与 Radix 不同，需写适配层 |

**执行子步骤**（以 `button` 为模板）：

```tsx
// src/components/ui/button.tsx（重构后）
import { Button as LobeButton, ActionIcon } from '@lobehub/ui'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import { cn } from '@/lib/utils'

// 保留旧 cva 定义 → 用于类型推导
const buttonVariants = cva(/* 不变 */, { variants: { variant: {...}, size: {...} } })

// variant 字符串映射到 Lobe UI
const LOBE_VARIANT = {
  default: 'primary',
  destructive: 'danger',
  outline: 'outline',
  secondary: 'filled',
  ghost: 'text',
  link: 'link',
  text: 'text',
  textStrong: 'link'
} as const

// size 字符串映射
const LOBE_SIZE = {
  default: 'middle',
  xs: 'small',
  sm: 'small',
  lg: 'large',
  icon: 'middle',
  'icon-xs': 'small',
  'icon-sm': 'small',
  'icon-lg': 'large',
  'icon-titlebar': 'small'
} as const

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, children, ...rest }, ref) => {
    if (asChild) {
      return <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...rest}>{children}</Slot>
    }
    return (
      <LobeButton
        ref={ref}
        type={LOBE_VARIANT[variant ?? 'default']}
        size={LOBE_SIZE[size ?? 'default']}
        className={cn(buttonVariants({ variant, size }), className)}
        {...rest}
      />
    )
  }
)
```

**验收**（每个组件）：

- [ ] `npm run type-check` 通过
- [ ] `npm run lint` 通过
- [ ] `npm run test:ui` 通过
- [ ] 视觉对比：`/__dev__/lobe-smoke` 展示新旧 2 个版本，肉眼可接受
- [ ] 业务侧 152 个文件 0 改动（`git diff --stat src/` 排除 `src/components/ui/` 应为空）

---

### Phase 3 — 扩展 5 原子 + 新增 Tooltip（1–2 天）

| Task | 组件 | 引用数 | 关键风险 |
|---|---|---|---|
| 3.1 | `textarea.tsx` | 5 | `autoResize` 行为 |
| 3.2 | `switch.tsx` | 5 | `loading` 状态 |
| 3.3 | `badge.tsx` | 5 | 5 个 variant (`default / secondary / outline / destructive / ghost`) 需映射 |
| 3.4 | `copy-button.tsx` | 8 | 内部用了 `Button`，等 2.1 完成 |
| 3.5 | `tooltip.tsx` | 0（**新增**） | 用户点名；引入 Lobe UI 的 `Tooltip` + 改造 `tooltip-icon-button.tsx`（当前只有 `title` 属性） |

**Tooltip 新增规范**（`src/components/ui/tooltip.tsx`）：

```tsx
import { Tooltip as LobeTooltip } from '@lobehub/ui'

export const TooltipProvider = LobeTooltip.Provider
export const Tooltip = LobeTooltip
export const TooltipTrigger = LobeTooltip.Trigger
export const TooltipContent = LobeTooltip.Content

// 改造 src/components/assistant-ui/tooltip-icon-button.tsx
// 现状：只用 HTML title（点击工具栏图标后约 1s 才出现原生提示，体验差）
// 升级：用 Lobe UI 的 Tooltip 实现真正即时提示
```

**验收**：
- [ ] `tooltip-icon-button.tsx` 改为 `<Tooltip><TooltipTrigger asChild>...</TooltipTrigger><TooltipContent>{tooltip}</TooltipContent></Tooltip>`
- [ ] 鼠标悬停立即出现（非原生 1s 延迟）
- [ ] 焦点 / 触摸事件同样触发

---

### Phase 4 — 收尾（1 天）

| Task | 验收 |
|---|---|
| 4.1 删除 Lobe UI 临时调试文件 `__dev__/lobe-smoke.tsx`（如不需要保留） | 文件移除 |
| 4.2 在 `README.md` / `CONTRIBUTING.md` 增加"Lobe UI 视觉指南"段落 | 文档存在 |
| 4.3 在 `src/theme/lobe-theme.ts` 增加注释：哪些 token 来自哪些 CSS 变量 | 可追溯 |
| 4.4 跑完整 `npm run test:desktop` + `npm run dist:win` | 打包通过 |
| 4.5 bundle size 对比：迁移前 vs 迁移后，控制在 +2 MB 以内 | 报告输出 |

---

## 3. CSS 变量 → Lobe Token 映射表

写 `src/theme/lobe-theme.ts` 时使用此表：

| 现有 CSS 变量 | 含义 | Lobe UI Token |
|---|---|---|
| `--background` | 主背景 | `bgBase` |
| `--foreground` | 主文字 | `textBase` |
| `--primary` | 主色 | `colorPrimary` |
| `--primary-foreground` | 主色按钮文字 | `colorTextLightSolid` |
| `--muted` | 次级背景 | `bgElevated` |
| `--muted-foreground` | 次级文字 | `textTertiary` |
| `--destructive` | 危险色 | `colorError` |
| `--border` / `--input` | 边框 | `colorBorder` |
| `--ring` | 焦点环 | `colorFocus` |
| `--accent` | 强调背景 | `colorFillTertiary` |
| `--radius` | 圆角 | `borderRadius` |

---

## 4. 不在本期范围（明确写出，避免越界）

- ❌ AI 渲染层（`streamdown` / `react-shiki` / `katex`）— 已是最优
- ❌ `src/components/assistant-ui/` 下的 `thread.tsx` 等业务组件 — 仅 `tooltip-icon-button` 触达
- ❌ `electron/` 目录 — 桌面壳层，与视觉无关
- ❌ i18n 体系（`user-overrides.ts` 等）— 与本次无关
- ❌ `Sidebar` / `Sheet` / `Tabs` / `ScrollArea` / `Popover` / `Separator` — 业务使用为 0 或低频
- ❌ 主题切换逻辑（dark/light）— 沿用现有 `useTheme`

---

## 5. 给后续 Agent 的交接清单

执行 Phase 1 之前请确认：

1. `codegraph` 已就绪（已 `init` + `index`）
2. 已有 dev 端口跑通：`npm run dev:renderer`
3. 当前分支干净（`git status` 无未提交改动，避免迁移时混入）

每个 Phase 完成后请：

1. 跑：`npm run type-check && npm run lint && npm run test:ui`
2. 用 `codegraph status` 看组件节点数变化
3. 截图对比 `__dev__/lobe-smoke` 与旧版视觉
4. 更新本文档底部"实施记录"小节

---

## 6. 风险与回退

| 风险 | 概率 | 影响 | 回退方案 |
|---|---|---|---|
| Lobe UI 体积过大（+1.5 MB） | 中 | 安装包变大 | 1) Vite 拆 chunk；2) 仅保留使用到的组件子集 |
| `antd-style` 与 Tailwind v4 主题变量冲突 | 中 | 主题不一致 | 1) 严格走 token 映射表；2) 失败时仅替换 button + 关键组件 |
| Lobe UI 的 `Select` API 与 Radix 差异大 | 中 | select.tsx 改造阻塞 | 退到保留 `select.tsx` 旧实现，2.5 标"未迁移" |
| 业务侧 152 文件发现 import 路径假设 | 低 | 0 改动承诺被打破 | 立即停 Phase，全量回退 Lobe UI |
| 视觉对比不通过 | 中 | 整体返工 | 在 2.1 button 完成时立即评审，不通过则停止后续 |

---

## 7. 实施记录（边做边填）

| Phase | 日期 | 状态 | 备注 |
|---|---|---|---|
| Phase 1 环境接入 | — | ⏳ 待启动 | |
| Phase 2 核心 5 原子 | — | — | |
| Phase 3 扩展 + Tooltip | — | — | |
| Phase 4 收尾 | — | — | |
