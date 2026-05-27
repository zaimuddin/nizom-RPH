---
version: alpha
name: nizom RPH v2 Strict Generation Profile
description: Strict DESIGN.md profile for deterministic AI UI generation in nizom RPH, with explicit component variants, state mappings, and page blueprints.
colors:
  primary: '#111827'
  secondary: '#6B7280'
  tertiary: '#2563EB'
  neutral: '#F8FAFC'
  surface: '#FFFFFF'
  surface-alt: '#F3F4F6'
  surface-muted: '#EEF2F7'
  border: '#E5E7EB'
  border-strong: '#CBD5E1'
  text-primary: '#111827'
  text-heading: '#1F2937'
  text-body: '#374151'
  text-muted: '#6B7280'
  on-dark: '#F8FAFC'
  info: '#1D4ED8'
  info-soft: '#EFF6FF'
  success: '#166534'
  success-soft: '#F0FDF4'
  warning: '#C2410C'
  warning-soft: '#FFFBEB'
  danger: '#DC2626'
  danger-soft: '#FEF2F2'
  focus-ring: '#2563EB'
  overlay: '#0F172A'
  shadow: '#000000'
  accent-jadual: '#9333EA'
  accent-entri: '#4D7C0F'
  accent-rekod: '#A21CAF'
  accent-pantau: '#EA580C'
  accent-profil: '#0284C7'
  accent-urusnizom: '#1E3A8A'
  theme-charcoal-bg: '#111827'
  theme-charcoal-surface: '#1F2937'
  theme-midnight-bg: '#18181B'
  theme-midnight-surface: '#27272A'
  theme-obsidian-bg: '#0F172A'
  theme-obsidian-surface: '#1E293B'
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
    backgroundColor: '{colors.neutral}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-md}'
    rounded: '{rounded.lg}'
    padding: '{spacing.xl}'

  header-sticky:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-heading}'
    typography: '{typography.heading-md}'
    rounded: '{rounded.md}'
    height: 64px

  module-logo-chip:
    backgroundColor: '{colors.tertiary}'
    textColor: '{colors.on-dark}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.md}'
    width: 48px
    height: 36px

  module-card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.xl}'
    padding: '{spacing.xl}'
  module-card-hover:
    backgroundColor: '{colors.surface}'
  module-card-active:
    backgroundColor: '{colors.surface-alt}'

  button-primary:
    backgroundColor: '{colors.tertiary}'
    textColor: '{colors.on-dark}'
    typography: '{typography.label-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  button-primary-hover:
    backgroundColor: '{colors.info}'
  button-primary-active:
    backgroundColor: '{colors.info}'
  button-primary-focus:
    backgroundColor: '{colors.tertiary}'
  button-primary-disabled:
    backgroundColor: '{colors.secondary}'
    textColor: '{colors.on-dark}'

  button-secondary:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-body}'
    typography: '{typography.label-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  button-secondary-hover:
    backgroundColor: '{colors.surface-muted}'
  button-secondary-active:
    backgroundColor: '{colors.surface-alt}'
  button-secondary-focus:
    backgroundColor: '{colors.surface-alt}'
  button-secondary-disabled:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-muted}'

  button-danger:
    backgroundColor: '{colors.danger}'
    textColor: '{colors.on-dark}'
    typography: '{typography.label-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  button-danger-hover:
    backgroundColor: '{colors.danger}'
  button-danger-active:
    backgroundColor: '{colors.danger}'
  button-danger-focus:
    backgroundColor: '{colors.danger}'
  button-danger-disabled:
    backgroundColor: '{colors.secondary}'
    textColor: '{colors.on-dark}'

  input-text:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  input-text-hover:
    backgroundColor: '{colors.surface}'
  input-text-focus:
    backgroundColor: '{colors.surface}'
  input-text-disabled:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-muted}'
  input-text-error:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'

  textarea-auto:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.sm}'
  textarea-auto-focus:
    backgroundColor: '{colors.surface}'
  textarea-auto-disabled:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-muted}'

  select-default:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  select-default-focus:
    backgroundColor: '{colors.surface}'
  select-default-disabled:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-muted}'

  checkbox-default:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    rounded: '{rounded.sm}'
    width: 16px
    height: 16px
  checkbox-default-checked:
    backgroundColor: '{colors.accent-jadual}'
    textColor: '{colors.on-dark}'
  checkbox-default-focus:
    backgroundColor: '{colors.surface}'
  checkbox-default-disabled:
    backgroundColor: '{colors.surface-alt}'

  badge-status-info:
    backgroundColor: '{colors.info-soft}'
    textColor: '{colors.info}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.pill}'
    padding: '{spacing.sm}'
  badge-status-success:
    backgroundColor: '{colors.success-soft}'
    textColor: '{colors.success}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.pill}'
    padding: '{spacing.sm}'
  badge-status-warning:
    backgroundColor: '{colors.warning-soft}'
    textColor: '{colors.warning}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.pill}'
    padding: '{spacing.sm}'
  badge-status-danger:
    backgroundColor: '{colors.danger-soft}'
    textColor: '{colors.danger}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.pill}'
    padding: '{spacing.sm}'

  table-sticky-header:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-heading}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.md}'
  table-row-default:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
  table-row-hover:
    backgroundColor: '{colors.surface-alt}'
  table-cell-sticky:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'

  modal-surface:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.lg}'
    padding: '{spacing.xl}'
  modal-overlay:
    backgroundColor: '{colors.overlay}'
    textColor: '{colors.on-dark}'
  modal-surface-danger:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.danger}'

  dropdown-menu:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.lg}'
    padding: '{spacing.sm}'
  dropdown-menu-item:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.sm}'
  dropdown-menu-item-hover:
    backgroundColor: '{colors.surface-alt}'
  dropdown-menu-item-active:
    backgroundColor: '{colors.info-soft}'
    textColor: '{colors.info}'

  skeleton-block:
    backgroundColor: '{colors.border}'
    rounded: '{rounded.md}'
  skeleton-line-sm:
    backgroundColor: '{colors.border}'
    rounded: '{rounded.sm}'
    height: 10px
  skeleton-line-md:
    backgroundColor: '{colors.border}'
    rounded: '{rounded.sm}'
    height: 14px
  spinner-ring:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.tertiary}'
    size: 24px

  empty-state-panel:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-muted}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.lg}'
    padding: '{spacing.xl}'

  toast-success:
    backgroundColor: '{colors.success-soft}'
    textColor: '{colors.success}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
  toast-error:
    backgroundColor: '{colors.danger-soft}'
    textColor: '{colors.danger}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
---

## Overview

Dokumen ini ialah spesifikasi ketat untuk AI generation dalam projek nizom RPH. Tujuannya ialah mengurangkan variasi rawak, memastikan konsistensi visual antara modul, dan mengekalkan tingkah laku UI selari dengan implementasi produksi.

Objektif utama:

- Deterministik: output AI mesti mematuhi token dan varian yang dinyatakan.
- Konsisten: komponen yang sama mesti mengekalkan rupa dan state yang sama pada semua halaman.
- Serasi produksi: selari dengan tema runtime, akses role, dan kontrak data Google Apps Script.

## Colors

### Theme Policy

Tema yang dibenarkan sahaja:

- cerah
- charcoal
- midnight
- obsidian

AI mesti:

- Menggunakan semantic colors dari token.
- Tidak memperkenalkan warna baru tanpa token baharu.
- Menjaga kontras sekurang-kurangnya setara WCAG AA untuk teks utama.

### Module Accent Policy

AI mesti mengekalkan identiti modul berikut:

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
- Kandungan Arab/Jawi: arabic-md.
- Kandungan Tamil: tamil-md.
- Kandungan Cina: chinese-md.

### Strict Text Hierarchy

AI mesti mematuhi hierarki ini:

- Tajuk halaman: display-lg atau heading-lg.
- Tajuk seksyen: heading-md.
- Label form dan metadata: label-sm atau label-xs.
- Isi kandungan: body-md atau body-sm.

## Layout

### Breakpoint Rules

- Mobile-first.
- Breakpoint rasmi: 640, 768, 1024, 1280.

AI mesti:

- Mengutamakan single-column pada mobile.
- Menukar kepada multi-column hanya selepas sm/md mengikut konteks.
- Menjaga jarak minimum antara blok pada spacing md.

### Page Blueprint Rules

Blueprint wajib setiap jenis halaman:

- Dashboard: sticky header + grid module-card + CTA primary.
- Data entry page: sticky header + filter/action row + editor/table + footer actions.
- Monitoring/records page: filter row + sticky table + detail modal.
- Admin page: segmented panels + explicit destructive confirmations.

## Elevation & Depth

### Z-Index Contract

- Sticky layer: 30-50.
- Menu dropdown layer: 1000.
- Modal critical layer: 99999.

### Motion Contract

AI boleh menggunakan motion berikut sahaja:

- fadeIn 0.15s-0.2s ease-out
- scaleIn 0.2s ease-out
- slideUp 0.5s ease-out
- spin 1s-2s linear
- pulse 2s ease-in-out

## Shapes

AI mesti menggunakan rounded scale dari token sahaja.

Peraturan:

- Butang/input kecil: rounded md.
- Kad/panel: rounded lg hingga xl.
- Badge/avatars/chips: rounded pill.

## Components

### Strict Variant Matrix

AI mesti menyokong state berikut apabila komponen interaktif dijana:

- default
- hover
- active
- focus
- disabled
- error (untuk input)

Komponen minimum yang WAJIB tersedia:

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

- Menggunakan komponen tokenized, bukan utility raw bercampur aduk tanpa padanan token.
- Menghasilkan semua varian state untuk komponen interaktif.
- Mengelakkan varian visual yang tidak dipetakan dalam token.

## Do's and Don'ts

### Do

- Ikut token reference untuk semua elemen visual.
- Kekalkan varian state lengkap untuk komponen interaktif.
- Guna struktur halaman mengikut blueprint jenis halaman.
- Pastikan feedback state sentiasa jelas: loading, success, error, empty, disabled.
- Kekalkan integrasi tema runtime dan role-aware menu behavior.

### Don't

- Jangan cipta warna/typography/radius baru secara ad hoc.
- Jangan hasilkan komponen interaktif tanpa focus dan disabled state.
- Jangan gunakan modal tanpa overlay dan tanpa tindakan batal jelas.
- Jangan keluarkan jadual data berat tanpa sticky header atau fallback scroll.
- Jangan ubah kontrak data response { success, data, error }.

### Generation Guardrails

AI generation dianggap tidak patuh jika:

- Mengabaikan satu atau lebih varian state wajib.
- Menghasilkan gaya yang bercanggah dengan module accent policy.
- Menggunakan elemen form tanpa state error atau disabled.
- Menghasilkan struktur halaman yang tidak sepadan dengan blueprint page type.

### Accessibility Minimum

Set minimum wajib untuk generation:

- Focus visible pada semua elemen interaktif.
- Label atau aria-label pada control yang tidak self-descriptive.
- Contrast teks utama terhadap latar minimum setara AA.
- Status asynchronous perlu ada indikator visual yang jelas.
