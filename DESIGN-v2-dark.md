---

version: alpha
name: nizom RPH v2 Dark-Only Strict Generation Profile
description: Strict dark-mode-only DESIGN.md profile for deterministic AI UI generation in nizom RPH. Light mode output is disallowed.
colors:
primary: "#0F172A"
secondary: "#475569"
tertiary: "#60A5FA"
neutral: "#0F172A"
surface: "#1E293B"
surface-alt: "#243246"
surface-muted: "#131D30"
border: "#334155"
border-strong: "#475569"
text-primary: "#F8FAFC"
text-heading: "#F1F5F9"
text-body: "#CBD5E1"
text-muted: "#94A3B8"
on-dark: "#F8FAFC"
info: "#60A5FA"
info-soft: "#0F2744"
success: "#6EE7B7"
success-soft: "#064E3B"
warning: "#FB923C"
warning-soft: "#3A2616"
danger: "#F87171"
danger-soft: "#3A1E24"
focus-ring: "#93C5FD"
overlay: "#0A0F1A"
shadow: "#000000"
accent-jadual: "#A855F7"
accent-entri: "#84CC16"
accent-rekod: "#C026D3"
accent-pantau: "#F97316"
accent-profil: "#0EA5E9"
accent-urusnizom: "#3B82F6"
theme-charcoal-bg: "#111827"
theme-charcoal-surface: "#1F2937"
theme-midnight-bg: "#18181B"
theme-midnight-surface: "#27272A"
theme-obsidian-bg: "#0F172A"
theme-obsidian-surface: "#1E293B"
typography:
display-lg:
fontFamily: Inter
fontSize: 1.75rem
fontWeight: 800
lineHeight: 1.1
letterSpacing: -0.02em
heading-lg:
fontFamily: Inter
fontSize: 1.25rem
fontWeight: 800
lineHeight: 1.2
heading-md:
fontFamily: Inter
fontSize: 1.125rem
fontWeight: 700
lineHeight: 1.25
heading-sm:
fontFamily: Inter
fontSize: 1rem
fontWeight: 700
lineHeight: 1.3
body-md:
fontFamily: Noto Sans
fontSize: 1rem
fontWeight: 400
lineHeight: 1.5
body-sm:
fontFamily: Noto Sans
fontSize: 0.875rem
fontWeight: 400
lineHeight: 1.45
label-sm:
fontFamily: Inter
fontSize: 0.8125rem
fontWeight: 600
lineHeight: 1.2
letterSpacing: 0.02em
label-xs:
fontFamily: Inter
fontSize: 0.75rem
fontWeight: 600
lineHeight: 1.2
letterSpacing: 0.04em
arabic-md:
fontFamily: Noto Naskh Arabic
fontSize: 1.2rem
fontWeight: 600
lineHeight: 1.7
tamil-md:
fontFamily: Noto Sans Tamil
fontSize: 1rem
fontWeight: 400
lineHeight: 1.5
chinese-md:
fontFamily: Noto Sans SC
fontSize: 1rem
fontWeight: 400
lineHeight: 1.5
rounded:
xs: 2px
sm: 4px
md: 8px
lg: 12px
xl: 16px
xxl: 20px
pill: 9999px
spacing:
xxs: 2px
xs: 4px
sm: 8px
md: 12px
lg: 16px
xl: 24px
xxl: 32px
xxxl: 40px
components:
app-shell:
backgroundColor: "{colors.neutral}"
textColor: "{colors.text-body}"
typography: "{typography.body-md}"
rounded: "{rounded.lg}"
padding: "{spacing.xl}"

header-sticky:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-heading}"
typography: "{typography.heading-md}"
rounded: "{rounded.md}"
height: 64px

module-logo-chip:
backgroundColor: "{colors.tertiary}"
textColor: "{colors.on-dark}"
typography: "{typography.label-xs}"
rounded: "{rounded.md}"
width: 48px
height: 36px

module-card:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.xl}"
padding: "{spacing.xl}"
module-card-hover:
backgroundColor: "{colors.surface-alt}"
module-card-active:
backgroundColor: "{colors.surface-muted}"

button-primary:
backgroundColor: "{colors.tertiary}"
textColor: "{colors.on-dark}"
typography: "{typography.label-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"
height: 40px
button-primary-hover:
backgroundColor: "{colors.focus-ring}"
button-primary-active:
backgroundColor: "{colors.info}"
button-primary-focus:
backgroundColor: "{colors.tertiary}"
button-primary-disabled:
backgroundColor: "{colors.secondary}"
textColor: "{colors.text-muted}"

button-secondary:
backgroundColor: "{colors.surface-alt}"
textColor: "{colors.text-body}"
typography: "{typography.label-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"
height: 40px
button-secondary-hover:
backgroundColor: "{colors.surface-muted}"
button-secondary-active:
backgroundColor: "{colors.surface-alt}"
button-secondary-focus:
backgroundColor: "{colors.surface-alt}"
button-secondary-disabled:
backgroundColor: "{colors.surface-muted}"
textColor: "{colors.text-muted}"

button-danger:
backgroundColor: "{colors.danger}"
textColor: "{colors.on-dark}"
typography: "{typography.label-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"
height: 40px
button-danger-hover:
backgroundColor: "{colors.danger}"
button-danger-active:
backgroundColor: "{colors.danger}"
button-danger-focus:
backgroundColor: "{colors.danger}"
button-danger-disabled:
backgroundColor: "{colors.secondary}"
textColor: "{colors.text-muted}"

input-text:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"
height: 40px
input-text-hover:
backgroundColor: "{colors.surface-alt}"
input-text-focus:
backgroundColor: "{colors.surface}"
input-text-disabled:
backgroundColor: "{colors.surface-muted}"
textColor: "{colors.text-muted}"
input-text-error:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"

textarea-auto:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.md}"
padding: "{spacing.sm}"
textarea-auto-focus:
backgroundColor: "{colors.surface}"
textarea-auto-disabled:
backgroundColor: "{colors.surface-muted}"
textColor: "{colors.text-muted}"

select-default:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"
height: 40px
select-default-focus:
backgroundColor: "{colors.surface}"
select-default-disabled:
backgroundColor: "{colors.surface-muted}"
textColor: "{colors.text-muted}"

checkbox-default:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
rounded: "{rounded.sm}"
width: 16px
height: 16px
checkbox-default-checked:
backgroundColor: "{colors.accent-jadual}"
textColor: "{colors.on-dark}"
checkbox-default-focus:
backgroundColor: "{colors.surface}"
checkbox-default-disabled:
backgroundColor: "{colors.surface-muted}"

badge-status-info:
backgroundColor: "{colors.info-soft}"
textColor: "{colors.info}"
typography: "{typography.label-xs}"
rounded: "{rounded.pill}"
padding: "{spacing.sm}"
badge-status-success:
backgroundColor: "{colors.success-soft}"
textColor: "{colors.success}"
typography: "{typography.label-xs}"
rounded: "{rounded.pill}"
padding: "{spacing.sm}"
badge-status-warning:
backgroundColor: "{colors.warning-soft}"
textColor: "{colors.warning}"
typography: "{typography.label-xs}"
rounded: "{rounded.pill}"
padding: "{spacing.sm}"
badge-status-danger:
backgroundColor: "{colors.danger-soft}"
textColor: "{colors.danger}"
typography: "{typography.label-xs}"
rounded: "{rounded.pill}"
padding: "{spacing.sm}"

table-sticky-header:
backgroundColor: "{colors.surface-alt}"
textColor: "{colors.text-heading}"
typography: "{typography.label-xs}"
rounded: "{rounded.md}"
table-row-default:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
table-row-hover:
backgroundColor: "{colors.surface-alt}"
table-cell-sticky:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"

modal-surface:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.lg}"
padding: "{spacing.xl}"
modal-overlay:
backgroundColor: "{colors.overlay}"
textColor: "{colors.on-dark}"
modal-surface-danger:
backgroundColor: "{colors.surface}"
textColor: "{colors.danger}"

dropdown-menu:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.lg}"
padding: "{spacing.sm}"
dropdown-menu-item:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-body}"
typography: "{typography.body-sm}"
rounded: "{rounded.md}"
padding: "{spacing.sm}"
dropdown-menu-item-hover:
backgroundColor: "{colors.surface-alt}"
dropdown-menu-item-active:
backgroundColor: "{colors.info-soft}"
textColor: "{colors.info}"

skeleton-block:
backgroundColor: "{colors.border}"
rounded: "{rounded.md}"
skeleton-line-sm:
backgroundColor: "{colors.border}"
rounded: "{rounded.sm}"
height: 10px
skeleton-line-md:
backgroundColor: "{colors.border}"
rounded: "{rounded.sm}"
height: 14px
spinner-ring:
backgroundColor: "{colors.surface}"
textColor: "{colors.tertiary}"
size: 24px

empty-state-panel:
backgroundColor: "{colors.surface}"
textColor: "{colors.text-muted}"
typography: "{typography.body-sm}"
rounded: "{rounded.lg}"
padding: "{spacing.xl}"

toast-success:
backgroundColor: "{colors.success-soft}"
textColor: "{colors.success}"
typography: "{typography.body-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"
toast-error:
backgroundColor: "{colors.danger-soft}"
textColor: "{colors.danger}"
typography: "{typography.body-sm}"
rounded: "{rounded.md}"
padding: "{spacing.md}"

## Overview

Dokumen ini ialah profil strict dark-only untuk AI generation di nizom RPH. Ia mengunci hasil kepada mode gelap sahaja dan melarang sebarang output mode cerah.

Objektif utama:

- Deterministik: output AI mematuhi token dark-only.
- Konsisten: varian komponen seragam merentas semua modul.
- Selari produksi: padan dengan sistem tema charcoal, midnight, obsidian.

## Colors

### Theme Policy

Tema dibenarkan sahaja:

- charcoal
- midnight
- obsidian

Tema dilarang:

- cerah
- light

AI mesti:

- Menghasilkan permukaan asas gelap sahaja.
- Kekalkan teks terang pada latar gelap untuk kontras.
- Tidak menukar neutral/surface kepada nilai cerah.

### Module Accent Policy

AI mesti mengekalkan identiti modul berikut dalam konteks gelap:

- Jadual: accent-jadual
- Penulisan: accent-entri
- Rekod: accent-rekod
- Pemantauan: accent-pantau
- Profil: accent-profil
- Pengurusan: accent-urusnizom

## Typography

### Font Assignment Rules

- Tajuk dan label UI: Inter.
- Isi kandungan umum: Noto Sans.
- Arab/Jawi: arabic-md.
- Tamil: tamil-md.
- Cina: chinese-md.

### Strict Text Hierarchy

AI mesti mematuhi:

- Tajuk halaman: display-lg atau heading-lg.
- Tajuk seksyen: heading-md.
- Label form/metadata: label-sm atau label-xs.
- Isi kandungan: body-md atau body-sm.

## Layout

### Breakpoint Rules

- Mobile-first.
- Breakpoint rasmi: 640, 768, 1024, 1280.

AI mesti:

- Utamakan single-column di mobile.
- Naikkan ke multi-column hanya selepas sm/md.
- Kekalkan ruang minimum antara blok pada spacing md.

### Page Blueprint Rules

Blueprint wajib:

- Dashboard: sticky header + grid module-card + CTA primary.
- Data entry page: sticky header + row filter/action + editor/table + footer actions.
- Monitoring/records page: row penapis + sticky table + detail modal.
- Admin page: segmented panels + destructive confirmation jelas.

## Elevation & Depth

### Z-Index Contract

- Sticky layer: 30-50.
- Menu dropdown: 1000.
- Modal kritikal: 99999.

### Motion Contract

AI boleh guna:

- fadeIn 0.15s-0.2s ease-out
- scaleIn 0.2s ease-out
- slideUp 0.5s ease-out
- spin 1s-2s linear
- pulse 2s ease-in-out

## Shapes

AI mesti guna rounded scale token sahaja:

- Butang/input kecil: rounded md.
- Kad/panel: rounded lg hingga xl.
- Badge/chip/avatar: rounded pill.

## Components

### Strict Variant Matrix

Semua komponen interaktif mesti ada state:

- default
- hover
- active
- focus
- disabled
- error (input)

Komponen minimum wajib:

- header-sticky
- module-card
- button-primary, button-secondary, button-danger
- input-text, textarea-auto, select-default, checkbox-default
- table-sticky-header, table-row-default
- dropdown-menu
- modal-surface + modal-overlay
- badge-status-info/success/warning/danger
- skeleton-block + spinner-ring
- empty-state-panel
- toast-success + toast-error

### Component Composition Rules

AI mesti:

- Guna komponen bertoken, bukan campuran utiliti raw tanpa pemetaan token.
- Hasilkan varian state lengkap untuk setiap komponen interaktif.
- Elak varian visual di luar token yang ditetapkan.

## Do's and Don'ts

### Do

- Ikut token dark-only untuk semua elemen visual.
- Kekalkan varian state lengkap untuk komponen interaktif.
- Kekalkan feedback state jelas: loading, success, error, empty, disabled.
- Kekalkan role-aware behavior dan kontrak data produksi.

### Don't

- Jangan hasilkan latar cerah, panel putih, atau teks gelap atas latar gelap tanpa kontras mencukupi.
- Jangan cipta warna/typography/radius baharu secara ad hoc.
- Jangan hasilkan komponen interaktif tanpa focus dan disabled state.
- Jangan buang sticky header untuk jadual data berat.
- Jangan ubah kontrak response { success, data, error }.

### Generation Guardrails

Output AI dianggap tidak patuh jika:

- Menghasilkan mode cerah atau token mode cerah.
- Mengabaikan satu atau lebih varian state wajib.
- Menghasilkan gaya yang bercanggah dengan module accent policy.
- Menghasilkan struktur halaman yang tidak sepadan dengan blueprint.

### Accessibility Minimum

Set minimum wajib:

- Focus visible pada semua elemen interaktif.
- Label atau aria-label pada control yang tidak self-descriptive.
- Contrast teks pada latar gelap minimum setara WCAG AA.
- Status asynchronous ada indikator visual yang jelas.
