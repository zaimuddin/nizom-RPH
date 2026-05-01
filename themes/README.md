# nizom RPH — Sistem Tema CSS

Folder ini mengandungi fail-fail CSS tema untuk sistem nizom RPH.

## Fail-Fail Tema

| Fail | Keterangan |
|------|------------|
| `nizom-theme-light.css` | **Tema Cerah** — semua warna asal, dengan CSS variables |
| `nizom-theme-dark-obsidian.css` | **Tema Gelap Obsidian** — biru-hitam elegan |
| `nizom-theme-dark-charcoal.css` | **Tema Gelap Charcoal** — abu-arang neutral bersih |
| `nizom-theme-dark-midnight.css` | **Tema Gelap Midnight** — zinc/pewter hangat |

---

## Cara Penggunaan

### 1. Tema Cerah (sedia ada)

Dalam fail HTML, tambah tag `<link>` **selepas** Tailwind CDN supaya override warna berjaya:

```html
<!-- Tailwind CDN dahulu -->
<script src="https://cdn.tailwindcss.com"></script>
<!-- Kemudian tema nizom (selepas Tailwind) -->
<link rel="stylesheet" href="themes/nizom-theme-light.css">
```

### 2. Tukar Kepada Tema Gelap

Gantikan sahaja nama fail CSS tema. Contohnya untuk Obsidian:

```html
<script src="https://cdn.tailwindcss.com"></script>
<!-- Gantikan tema cerah dengan tema gelap pilihan -->
<link rel="stylesheet" href="themes/nizom-theme-dark-obsidian.css">
```

### 3. Tukar Tema Secara Dinamik (JavaScript)

Untuk menukar tema tanpa memuatkan semula halaman:

```javascript
// Fungsi tukar tema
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

// Muatkan tema yang disimpan
const temaSimpan = localStorage.getItem('nizom-tema') || 'cerah';
tukarTema(temaSimpan);
```

Dalam HTML:
```html
<link id="nizom-tema" rel="stylesheet" href="themes/nizom-theme-light.css">
```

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
--color-page-bg-*        → Latar belakang halaman
--color-surface-*        → Permukaan panel/kad
--color-border-*         → Sempadan
--color-text-*           → Teks pelbagai peringkat
--color-skeleton-*       → Skeleton/loading placeholder
--color-scrollbar-*      → Scrollbar
--color-checkbox-*       → Checkbox
--shadow-*               → Warna bayang
--color-accent-*         → Warna aksen jenama
--color-theme-rekod-*    → Tema khas Rekod RPH
--color-logo-*           → Gradient logo mengikut halaman
--color-success-*        → Warna kejayaan
```

---

## Nota Teknikal

- Fail tema mesti dimuatkan **selepas** Tailwind CDN supaya override kelas Tailwind berjaya
- Kelas Tailwind seperti `bg-white`, `bg-gray-50`, `text-gray-900`, dan lain-lain dioverride dengan `!important` untuk memastikan tema berfungsi
- Fail tema **tidak mengubah** stail Tailwind CSS untuk kelas-kelas yang tidak berkaitan warna
- SweetAlert2, dropdown portal, dan komponen React utama turut disokong
