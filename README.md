# TokoKu (Google Apps Script + Google Sheets)

TokoKu adalah template toko online ringan berbasis Google Apps Script (GAS) dengan Google Sheets sebagai database.
Project ini cocok untuk MVP, internal shop, atau belajar membangun backend + frontend tanpa server terpisah.

## Fitur Utama

- Backend API di `Code.gs` (`doGet` + `doPost` dengan action routing).
- Database otomatis di Google Sheets (`setupDatabase`).
- Seed data kategori dan produk default.
- Katalog dinamis (kategori, pencarian, detail produk).
- Keranjang dan checkout dengan kontrol qty (`-` / `+`).
- QRIS statis di checkout (dari settings).
- Link WhatsApp otomatis ke admin saat order dibuat.
- Custom popup UI (tanpa `alert` browser default).

## Tech Stack

- Google Apps Script (Web App)
- Google Sheets (storage)
- Vanilla HTML/CSS/JS (`index.html`)

## Screenshot

![TokoKu Screenshot 1](previews/Screenshot%202026-04-10%20174959.png)
![TokoKu Screenshot 2](previews/Screenshot%202026-04-10%20175010.png)
![TokoKu Screenshot 3](previews/Screenshot%202026-04-10%20175106.png)
![TokoKu Screenshot 4](previews/Screenshot%202026-04-10%20175118.png)

## Struktur File

- `Code.gs`: backend API, setup sheet, order flow, settings.
- `index.html`: frontend mobile app.
- `previews/`: screenshot UI.

## Struktur Sheet yang Dibuat Otomatis

`setupDatabase()` akan membuat sheet berikut:

- `categories`
- `products`
- `customers`
- `orders`
- `order_items`
- `settings`

## Quick Start

1. Buat atau buka Google Spreadsheet.
2. Buka `Extensions > Apps Script`.
3. Buat file script:
   - `Code.gs`
   - `index.html`
4. Paste isi file dari repository ini.
5. Jalankan fungsi `setupDatabase()` sekali dari editor Apps Script (authorize jika diminta).
6. Opsional: set spreadsheet target manual dengan:

```javascript
setSpreadsheetId("SPREADSHEET_ID_KAMU");
```

7. Deploy jadi web app:
   - `Deploy > New deployment > Web app`
   - `Execute as`: Me
   - `Who has access`: sesuai kebutuhan (mis. Anyone)
8. Buka URL `/exec` hasil deploy.

## Konfigurasi Penting

Konfigurasi disimpan di sheet `settings`:

- `WA_PHONE`
- `QRIS_STATIC_URL`
- `QRIS_MERCHANT_NAME`
- `QRIS_NOTE`
- `QRIS_ENABLED`

Jika `QRIS_ENABLED=TRUE` dan `QRIS_STATIC_URL` terisi, gambar QRIS akan tampil di checkout.

## API Actions (Ringkas)

Semua response backend dibungkus format:

```json
{
  "ok": true,
  "data": {},
  "timestamp": "..."
}
```

GET actions:

- `?action=ping`
- `?action=getCatalog`
- `?action=getCategories`
- `?action=getProducts`
- `?action=getProductDetail&productId=...`
- `?action=getOrders`
- `?action=getSettings`

POST actions (JSON body):

- `setupDatabase`
- `saveSettings`
- `saveCategory`
- `saveProduct`
- `createOrder`

Contoh POST:

```json
{
  "action": "createOrder",
  "customer": {
    "name": "Budi",
    "phone": "081234567890",
    "address": "Jl. Mawar No. 1"
  },
  "items": [
    { "productId": "PRD-xxx", "qty": 2 }
  ],
  "notes": "Kirim sore",
  "paymentMethod": "QRIS"
}
```

## Catatan Deploy

- Setelah update kode, deploy versi baru lalu hard refresh browser.
- Jika katalog kosong, cek apakah `setupDatabase()` sudah sukses dijalankan.
- Jika frontend berjalan di HTML Service GAS, komunikasi backend akan memakai `google.script.run`.

## Kontribusi

Pull request dan issue sangat terbuka.
Jika ingin kontribusi fitur, sertakan deskripsi perubahan dan langkah test singkat.

## Komunitas

Mau belajar Google Apps Script bareng-bareng? Yuk gabung grup WhatsApp:

https://chat.whatsapp.com/HhXHuhvQtQYAnRtR8uCil5?mode=gi_t
