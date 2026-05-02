# nizom RPH — Sistem Tema CSS

Folder ini mengandungi fail-fail CSS tema untuk sistem nizom RPH.

## Fail-Fail Tema

| Fail | Keterangan |
|------|------------|
| `nizom-theme-light.css` | **Tema Cerah** — semua warna asal, dengan CSS variables |
| `nizom-theme-dark-obsidian.css` | **Tema Gelap Obsidian** — biru-hitam elegan (slate-900) |
| `nizom-theme-dark-charcoal.css` | **Tema Gelap Charcoal** — abu-arang neutral bersih (gray-900) |
| `nizom-theme-dark-midnight.css` | **Tema Gelap Midnight** — zinc/pewter hangat (zinc-900) |

---

## Cara Penggunaan

### 1. Muatkan tema (mesti selepas Tailwind CDN)

```html
<!-- Tailwind CDN dahulu -->
<script src="https://cdn.tailwindcss.com"></script>
<!-- Kemudian tema nizom (selepas Tailwind supaya override berjaya) -->
<link rel="stylesheet" href="themes/nizom-theme-light.css">
```

### 2. Tukar Kepada Tema Gelap

Gantikan nama fail CSS tema sahaja:

```html
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="themes/nizom-theme-dark-obsidian.css">
```

### 3. Tukar Tema Secara Dinamik (JavaScript)

```javascript
function tukarTema(namaTema) {
  const link = document.getElementById('nizom-tema');
  const temaPilihan = {
    'cerah':    'themes/nizom-theme-light.css',
    'obsidian': 'themes/nizom-theme-dark-obsidian.css',
    'charcoal': 'themes/nizom-theme-dark-charcoal.css',
    'midnight': 'themes/nizom-theme-dark-midnight.css',
  };
  if (link && temaPilihan[namaTema]) {
    link.href = temaPilihan[namaTema];
    localStorage.setItem('nizom-tema', namaTema);
  }
}

// Muatkan tema yang disimpan semasa halaman dibuka
const temaSimpan = localStorage.getItem('nizom-tema') || 'cerah';
tukarTema(temaSimpan);
```

Dalam HTML (gantikan `<link>` statik):
```html
<link id="nizom-tema" rel="stylesheet" href="themes/nizom-theme-light.css">
```

---

## Seni Bina Tema

### Struktur Halaman HTML

| Halaman | Header/Logo |
|---------|-------------|
| `index.html` | Static shell sendiri dengan CSS dalam `<style>` |
| Semua halaman lain | **`SharedModuleMenu.html`** (komponen dikongsi via `<?!= include() ?>`) |

### Warna Logo Modul

> **Nota:** `index.html` mempunyai static shell tersendiri menggunakan CSS inline.
> Warna logo dalam static shell `index.html` (biru/indigo) **berbeza** dari pautan
> "Aplikasi nizom RPH" dalam dropdown `SharedModuleMenu` (amber/oren — `from-yellow-500
> via-orange-800 to-amber-600`). Ini adalah reka bentuk yang disengajakan.

| Modul | Gradient Logo | Aksen Teks |
|-------|---------------|------------|
| Dashboard / index.html static shell | blue-600 → indigo-600 | blue-600 (`#2563eb`) |
| Pautan Home dalam SharedModuleMenu dropdown | yellow-500 → orange-800 → amber-600 | amber-800 (`#92400e`) |
| Jadual | purple-600 → indigo-600 | purple-600 (`#9333ea`) |
| Penulisan RPH | lime-600 → emerald-700 | lime-700 (`#4d7c0f`) |
| Rekod RPH | fuchsia-700 → purple-900 | fuchsia-700 (`#a21caf`) |
| Pemantauan | orange-600 → red-700 | orange-600 (`#ea580c`) |
| Profil Guru | sky-600 → blue-600 | sky-600 (`#0284c7`) |
| Pengurusan | slate-700 → blue-700 | blue-800 (`#1e3a8a`) |

---

## Perbandingan Warna Tema Gelap

### Obsidian (Biru-Hitam Elegan)
| Peranan | Warna Cerah | Warna Gelap |
|---------|-------------|-------------|
| Latar halaman | `#f8fafc` | `#0f172a` (slate-900) |
| Panel/kad | `#ffffff` | `#1e293b` (slate-800) |
| Teks utama | `#111827` | `#f8fafc` (slate-50) |
| Teks biasa | `#374151` | `#cbd5e1` (slate-300) |
| Sempadan | `#e5e7eb` | `#334155` (slate-700) |

### Charcoal (Abu-Arang Neutral)
| Peranan | Warna Cerah | Warna Gelap |
|---------|-------------|-------------|
| Latar halaman | `#f8fafc` | `#111827` (gray-900) |
| Panel/kad | `#ffffff` | `#1f2937` (gray-800) |
| Teks utama | `#111827` | `#f9fafb` (gray-50) |
| Teks biasa | `#374151` | `#d1d5db` (gray-300) |
| Sempadan | `#e5e7eb` | `#374151` (gray-700) |

### Midnight (Zinc Hangat)
| Peranan | Warna Cerah | Warna Gelap |
|---------|-------------|-------------|
| Latar halaman | `#f8fafc` | `#18181b` (zinc-900) |
| Panel/kad | `#ffffff` | `#27272a` (zinc-800) |
| Teks utama | `#111827` | `#fafafa` (zinc-50) |
| Teks biasa | `#374151` | `#d4d4d8` (zinc-300) |
| Sempadan | `#e5e7eb` | `#3f3f46` (zinc-700) |

---

## Struktur CSS Variables

Semua warna disimpan sebagai CSS custom properties dalam `:root`. Fail tema gelap hanya mengoverride nilai-nilai tersebut.

### Kategori Pemboleh Ubah

```
--color-page-bg-*           → Latar belakang halaman
--color-surface-*           → Permukaan panel/kad
--color-border-*            → Sempadan
--color-text-*              → Teks pelbagai peringkat
--color-overlay-*           → Warna overlay gelap
--color-skeleton-*          → Skeleton/loading placeholder
--color-scrollbar-*         → Scrollbar
--color-checkbox-*          → Checkbox
--shadow-*                  → Warna bayang
--color-accent-*            → Warna aksen biasa
--color-logo-{modul}-*      → Gradient logo mengikut modul
--color-accent-{modul}      → Warna aksen teks mengikut modul
--color-brand-highlight-*   → Warna highlight nama jenama
--color-theme-rekod-*       → Tema khas Rekod RPH (CSS gradient)
--color-status-*            → Warna badge status
```

---

## Nota Teknikal

- Fail tema mesti dimuatkan **selepas** Tailwind CDN supaya override kelas Tailwind berjaya
- Kelas Tailwind seperti `from-lime-600`, `to-blue-700`, `text-sky-600` dll. dioverride dengan `!important`
- `SharedModuleMenu.html` menggunakan kelas Tailwind gradient (`bg-gradient-to-br from-* to-*`) secara terus — tema mengoverride pemboleh ubah Tailwind `--tw-gradient-from` dan `--tw-gradient-to`
- `index.html` mempunyai static shell tersendiri dengan CSS inline; halaman lain menggunakan `SharedModuleMenu`
- SweetAlert2, dropdown portal, dan komponen React turut disokong
