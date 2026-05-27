---
version: alpha
name: nizom RPH
description: Design system formalization for the nizom RPH Google Apps Script web application, derived from production HTML/CSS/JS implementation.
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
  info: '#1D4ED8'
  success: '#166534'
  warning: '#C2410C'
  danger: '#DC2626'
  accent-indigo: '#4F46E5'
  accent-jadual: '#9333EA'
  accent-entri: '#4D7C0F'
  accent-rekod: '#A21CAF'
  accent-pantau: '#EA580C'
  accent-profil: '#0284C7'
  accent-urusnizom: '#1E3A8A'
  theme-charcoal-bg: '#111827'
  theme-midnight-bg: '#18181B'
  theme-obsidian-bg: '#0F172A'
  status-info-bg: '#EFF6FF'
  status-success-bg: '#F0FDF4'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 1.75rem
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.02em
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
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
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
  module-card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.xl}'
    padding: '{spacing.xl}'
  module-card-hover:
    backgroundColor: '{colors.surface}'
  button-primary:
    backgroundColor: '{colors.tertiary}'
    textColor: '{colors.surface}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  button-primary-hover:
    backgroundColor: '{colors.info}'
  button-danger:
    backgroundColor: '{colors.danger}'
    textColor: '{colors.surface}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  button-secondary:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-body}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  input-text:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.md}'
    height: 40px
  textarea-auto:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: '{spacing.sm}'
  badge-status-info:
    backgroundColor: '{colors.status-info-bg}'
    textColor: '{colors.info}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.pill}'
    padding: '{spacing.sm}'
  badge-status-success:
    backgroundColor: '{colors.status-success-bg}'
    textColor: '{colors.success}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.pill}'
    padding: '{spacing.sm}'
  table-sticky-header:
    backgroundColor: '{colors.surface-alt}'
    textColor: '{colors.text-heading}'
    typography: '{typography.label-xs}'
    rounded: '{rounded.md}'
  modal-surface:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-body}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.lg}'
    padding: '{spacing.xl}'
  skeleton-block:
    backgroundColor: '{colors.border}'
    rounded: '{rounded.md}'
  spinner-ring:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.tertiary}'
    size: 24px
---

## Overview

nizom RPH ialah aplikasi web serverless (Google Apps Script) untuk pengurusan Rancangan Pengajaran Harian sekolah Malaysia. Sistem reka bentuk ini dibina daripada implementasi sebenar di kod produksi dan menumpukan empat prinsip:

- Konsistensi antara modul: Jadual, Penulisan, Rekod, Pemantauan, Profil, dan Pengurusan.
- Responsif dan pantas: static shell, skeleton loading, serta progressive loading stages.
- Sokongan pelbagai bahasa: Melayu, Arab/Jawi, Cina, Tamil dengan font family berasingan.
- Penyesuaian tema: cerah, charcoal, midnight, obsidian melalui runtime theme injection.

Skop halaman yang diliputi:

- index.html (dashboard)
- RPH_Entri.html
- RPH_Jadual.html
- RPH_Pantau.html
- RPH_Profil.html
- RPH_Rekod.html
- RPH_Urusnizom.html
- SharedModuleMenu.html
- SharedThemeRuntime.html
- Theme_Cerah.html
- Theme_Charcoal.html
- Theme_Midnight.html
- Theme_Obsidian.html

## Colors

### Semantic Palette

Palet menggunakan token semantik dan bukan token raw per halaman. Warna kritikal:

- Primary text: #111827
- Body text: #374151
- Neutral page base: #F8FAFC
- Surface card/panel: #FFFFFF
- Border default: #E5E7EB
- Interactive primary: #2563EB
- Error action: #DC2626
- Success status: #166534
- Info status: #1D4ED8

### Module Identity Accents

Setiap modul mempunyai identiti warna tersendiri melalui gradient logo dan accent text:

- Jadual: Purple/Indigo
- Penulisan: Lime/Emerald
- Rekod: Fuchsia/Purple
- Pemantauan: Orange/Red
- Profil: Sky/Blue
- Pengurusan: Slate/Blue

### Theme System

Empat tema production:

- cerah: default light
- charcoal: dark neutral
- midnight: dark warm zinc
- obsidian: dark blue-black

Peraturan runtime:

- Tema dipilih daripada localStorage key nizom-tema-ui.
- Legacy value gelap dan dark dinormalkan ke obsidian.
- CSS tema diinjeksi ke style node #nizom-theme-style.
- Marker DOM: html[data-nizom-theme] dan body.theme-\*.
- Persist ke server dibuat secara debounce (250ms) melalui apiSimpanProfil.

## Typography

### Font Stack

- UI Heading: Inter (weights 300/400/600/800)
- UI Body: Noto Sans
- Arabic/Jawi: Noto Naskh Arabic
- Chinese: Noto Sans SC
- Tamil: Noto Sans Tamil
- Legacy fallback: Calibri

### Typographic Rules

- Tajuk modul: tebal, tracking ketat, hierarchy jelas.
- Isi kandungan: body-md/body-sm untuk kebolehbacaan tinggi.
- Label utiliti: uppercase kecil (0.75rem) untuk metadata.
- Kandungan Arab/Jawi: saiz lebih besar berbanding body Latin untuk keseimbangan visual.

### Dynamic Sizing

Beberapa komponen dalam RPH_Entri menggunakan clamp dan container query untuk mengekalkan kebolehbacaan pada lebar sempit.

## Layout

### Grid and Breakpoints

Sistem menggunakan Tailwind mobile-first breakpoints:

- sm: 640px
- md: 768px
- lg: 1024px
- xl: 1280px

Corak responsif utama:

- flex-col ke sm:flex-row
- hidden sm:block / sm:hidden
- px-2 ke sm:px-4
- text-xs ke sm:text-sm

### Core Page Structures

- Dashboard: sticky header + module card grid.
- Modul kerja: shared module header + content container + table/form zone.
- Data-heavy pages: sticky table headers/columns + horizontal scroll fallback.

### Loading Architecture

Semua halaman mematuhi corak staged loading:

- initial
- cached
- fetching
- complete

index.html menggunakan static shell terlebih dahulu sebelum hydration React untuk FCP lebih cepat.

## Elevation & Depth

Hierarki depth utama:

- Sticky headers/nav: z-index sekitar 30-50.
- Menu dropdown modul: sekitar z-[1000].
- Modal/overlay kritikal: sehingga z-[99999].

Jenis elevasi:

- Kad biasa: shadow-sm ke shadow-xl pada hover.
- Panel elevated/modal: shadow besar + border lembut.
- Glass panel: backdrop blur + semi-transparent surface untuk konteks admin.

Motion:

- fadeIn: 0.15s-0.2s
- scaleIn: 0.2s
- slideUp: 0.5s
- spin: 1-2s
- pulse skeleton: 2s

## Shapes

Bahasa bentuk menggunakan rounded geometry lembut:

- Control kecil: 4-8px
- Card dan panel: 12-16px
- Badge/avatars: pill/full circle

Aplikasi bentuk konsisten:

- Butang dan input: rounded-md
- Kad modul: rounded-2xl
- Avatar pengguna: rounded-full
- Status badges: rounded-full
- Dropdown/menu panel: rounded-xl

## Components

### Navigation and Header

SharedModuleMenu ialah komponen navigasi utama merentas semua modul (kecuali shell dashboard awal). Fungsi kritikal:

- Render identiti modul semasa.
- Dropdown modul mengikut akses role.
- Theme switcher 4 pilihan dengan ikon berasingan.
- Theme active visual ring state.

### Cards

Kad modul dashboard:

- White surface
- Accent strip/gradient identity
- Icon container
- Tajuk + deskripsi + CTA penuh lebar

### Forms and Inputs

Komponen input utama:

- Text input dengan focus ring kuat
- Textarea auto-resize
- Select dropdown
- Checkbox custom wrapper
- Date range controls

### Tables

Corak jadual utama:

- Sticky header row
- Sticky first column/corner
- Hover row feedback
- Mobile horizontal scroll
- Z-index layering untuk elak overlap artifacts

### Modal and Alerts

Dua mekanisme:

- SweetAlert2 untuk pengesahan/hasil tindakan.
- React custom modal (portal + backdrop blur) bagi flow kompleks.

### Feedback Components

- Skeleton blocks pada fasa loading.
- Spinner ring untuk proses async.
- Info/success badges.
- Empty-state message block dengan CTA.
- Error display inline atau modal ikut konteks risiko.

### Media Components

- Profile photo crop/upload (WebP, 100x100 target)
- RPH content image embedding menggunakan token [[IMG:fileId]]

### Interaction and Data Contracts

Client-server contract yang dijangka oleh komponen:

- success path: { success: true, data, error: null }
- error path: { success: false, error, data: null }

Komunikasi backend:

- google.script.run + withSuccessHandler + withFailureHandler
- local-dev guards apabila runtime GAS tiada
- batch request pattern di halaman tertentu untuk kurangkan round-trip

## Do's and Don'ts

### Do

- Gunakan token semantik, bukan warna literal inline.
- Kekalkan staged loading initial->cached->fetching->complete.
- Gunakan SharedModuleMenu untuk identiti dan navigasi konsisten.
- Pastikan tindakan kritikal ada feedback segera (toast/modal/status).
- Simpan pilihan tema secara local dan sync server secara non-blocking.
- Kekalkan role-based visibility pada menu dan tindakan sensitif.

### Don't

- Jangan bypass runtime tema dengan hardcoded CSS yang bercanggah.
- Jangan gabungkan terlalu banyak corak state berbeza dalam satu flow tanpa fallback error yang jelas.
- Jangan guna satu-satunya mod feedback; gabungkan visual state + mesej teks.
- Jangan hilangkan kebolehcapaian keyboard pada modal, dropdown, dan ikon butang.
- Jangan ubah kontrak response API tanpa mengemaskini semua consumer UI.

### Known Gaps to Improve

- Konsistensi state management: beberapa halaman masih dominan useState berbanding useReducer.
- Accessibility: ARIA coverage, focus trap modal, dan live region masih tidak menyeluruh.
- RTL layout: font RTL sudah ada, tetapi direction/layout RTL belum menyeluruh.
- Standardisasi injection pattern: data-\* vs JSON script vs globals masih bercampur.
