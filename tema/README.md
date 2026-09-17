# nizom RPH — Sistem Tema CSS

Folder ini mengandungi fail-fail CSS tema untuk sistem nizom RPH.

## Fail-Fail Tema

| Fail | Keterangan |
|------|------------|
| `nizom-theme-light.css` | **Tema Cerah** — semua warna asal, dengan CSS variables |
| `nizom-theme-dark-obsidian.css` | **Tema Gelap** (sebelum ini Obsidian) — biru-hitam pekat & kontras tinggi (`Tema_Gelap.html`) |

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
    'cerah': 'themes/nizom-theme-light.css',
    'gelap': 'themes/nizom-theme-dark-obsidian.css',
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

### Warna Logo Modul (SharedModuleMenu)

| Modul | Gradient Logo | Aksen Teks |
|-------|---------------|------------|
| Dashboard (index) | yellow-500 → orange-800 → amber-600 | orange-800 (`#9a3412`) |
| Jadual | purple-600 → indigo-600 | purple-600 (`#9333ea`) |
| Penulisan RPH | lime-600 → emerald-700 | lime-700 (`#4d7c0f`) |
| Rekod RPH | fuchsia-700 → purple-900 | fuchsia-700 (`#a21caf`) |
| Pemantauan | orange-600 → red-700 | orange-600 (`#ea580c`) |
| Profil Guru | sky-600 → blue-600 | sky-600 (`#0284c7`) |
| Pengurusan | slate-700 → blue-700 | blue-800 (`#1e3a8a`) |

---

## Perbandingan Warna Tema Gelap
 
### Gelap (Biru-Hitam Elegan / Slate-900)
| Peranan | Warna Cerah | Warna Gelap |
|---------|-------------|-------------|
| Latar halaman | `#f8fafc` | `#0f172a` (slate-900) |
| Panel/kad | `#ffffff` | `#1e293b` (slate-800) |
| Teks utama | `#111827` | `#f8fafc` (slate-50) |
| Teks biasa | `#374151` | `#cbd5e1` (slate-300) |
| Teks subtle/placeholder | `#64748b` | `#64748b` (slate-500) |
| Sempadan | `#e5e7eb` | `#334155` (slate-700) |

> **Nota:** Tema Charcoal dan Midnight telah digugurkan bagi memastikan konsistensi UX dan kontras visual yang optimum merentas semua modul.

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
