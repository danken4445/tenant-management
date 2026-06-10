# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** TenantManager
**Generated:** 2026-06-09 23:33:18
**Category:** Boarding House Tenant Management
**Theme:** Bento Box Grid (Modern, card-based dark mode dashboard with vibrant green status indicators)

---

## Global Rules

### Color Palette

| Role | Hex | Usage |
|------|-----|-------|
| Primary | `#0F172A` | Card background, active states |
| On Primary | `#FFFFFF` | Text on primary |
| Secondary | `#1E293B` | Input fields, sub-cards |
| Accent/CTA | `#22C55E` | Positive action, paid bills, active statuses |
| Background | `#020617` | Screen main background |
| Foreground | `#F8FAFC` | Primary text |
| Muted | `#94A3B8` | Secondary/muted text, metadata |
| Border | `#1E293B` | Separation lines, borders |
| Destructive | `#EF4444` | Overdue bills, critical actions, delete buttons |
| Warning/Pending | `#F59E0B` | Pending actions, yellow indicators |

**Color Notes:** Dark background with rich slate/blue-gray tones, accented with vibrant status colors (green for paid/active, red for overdue, amber/yellow for pending).

### Typography

- **Heading Font:** System Sans-Serif (Inter-like)
- **Body Font:** System Sans-Serif
- **Mood:** spatial, legible, clean, modern, neutral

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `space_xs` | `4px` | Tight gaps between related text elements |
| `space_sm` | `8px` | Gaps between icon and text, inline elements |
| `space_md` | `16px` | Standard page margins and card paddings |
| `space_lg` | `24px` | Section-level spacing |
| `space_xl` | `32px` | Large gaps |

### Shadow Depths (Mobile Elevation equivalents)

- Card elevation: 4 (subtle shadow with outline)
- Modal elevation: 8 (strong overlay focus)

---

## Component Specs

### Buttons

- **Primary Button:** `#22C55E` background, white text, 12px vertical / 24px horizontal padding, 12px border radius, semi-bold font.
- **Secondary Button:** Transparent background, border `#1E293B`, white or foreground text.
- **Destructive Button:** `#EF4444` background, white text.

### Cards

- Bento Box style card: `#0F172A` background, border `1px solid #1E293B`, `16px` border-radius, `16px` padding.

### Inputs

- Text inputs: `#1E293B` background, border `1px solid #334155`, `#F8FAFC` text, `12px` padding, `8px` border-radius.

---

## Anti-Patterns (Do NOT Use)

- ❌ **Emojis as structural icons** — Use vector icons (Lucide or native vector icons).
- ❌ **Low contrast text** — Ensure all body text is readable.
- ❌ **Instant state changes** — Use transitions/fade animations where possible.
- ❌ **Static placeholders** — Avoid hardcoded dummy text where database connection is expected.
