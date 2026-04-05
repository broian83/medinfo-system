# MedInfo System - Sistem Informasi Medis

Sistem penerimaan informasi medis dengan WhatsApp Bot, Form Online, dan Admin Dashboard.

## 📁 Struktur Project

```
medinfo-system/
├── backend/
│   └── worker.js              # Cloudflare Worker (API utama)
├── frontend/
│   ├── index.html             # Form Pengajuan
│   ├── style.css              # Styling
│   └── script.js              # Logic form
├── wa-bot/
│   ├── server.js              # WhatsApp Bot (whatsapp-web.js)
│   ├── package.json           # Dependencies
│   └── .env.example           # Environment template
├── admin-dashboard/
│   ├── index.html             # Dashboard Admin
│   └── script.js              # Logic dashboard
└── README.md
```

## 🚀 Setup & Deploy

### 1. Cloudflare Workers (Backend)

1. Buka [Cloudflare Dashboard](https://dash.cloudflare.com/) → Workers & Pages
2. Buka Worker `medinfo-api` → Edit
3. Paste isi `backend/worker.js` ke `worker.js`
4. Deploy

**Setup KV Binding:**
- Settings → Variables → KV Namespace Bindings → Add Binding
- Variable name: `MEDINFO_KV`
- KV Namespace: Pilih `MEDINFO_KV`

**Setup Secrets (Settings → Variables → Secrets):**
- `GOOGLE_SA_KEY` → Paste isi file JSON Service Account
- `WA_BOT_URL` → URL WA Bot (misal: `https://your-wa-bot.onrender.com`)
- `ADMIN_WA` → Nomor WA admin (format: `628xxx`)

### 2. Frontend Form (Netlify)

1. Buka [Netlify](https://app.netlify.com/)
2. Drag & drop folder `frontend/` ke dashboard
3. Atau connect GitHub repo untuk auto-deploy
4. Update URL di `frontend/script.js` baris 1 jika perlu

### 3. WA Bot (Node.js)

```bash
cd wa-bot
npm install
cp .env.example .env
# Edit .env sesuai kebutuhan
npm start
```

Scan QR Code yang muncul di terminal dengan WhatsApp.

**Deploy ke Render/Railway (opsional):**
- Push ke GitHub
- Connect repo ke Render/Railway
- Set build command: `cd wa-bot && npm install`
- Set start command: `cd wa-bot && npm start`
- Tambahkan environment variables di dashboard

### 4. Admin Dashboard (Netlify)

1. Drag & drop folder `admin-dashboard/` ke Netlify
2. Atau deploy sebagai site terpisah dari GitHub

## 🔧 Google Cloud Setup

### Service Account
1. Buka [Google Cloud Console](https://console.cloud.google.com/)
2. Buat project → Enable **Google Sheets API** & **Google Drive API**
3. Buat Service Account → Download JSON key
4. Share Google Sheet & Drive folder ke email Service Account (akses Editor)

### Google Sheet
- Sheet ID: `1CvRVP2nBRPdyiZiewPfTx0aEQnnZTPphoh2YiQNDATw`
- Tab: `Pengajuan`, `Dokumen`, `KnowledgeBase`, `Admin_Settings`

### Google Drive
- Folder ID: `18hqD5UPyoZAwLI3dWpXxE9UxBsmdylMg`

## 📋 Fitur

### Form Pengajuan
- Multi-step form (4 langkah)
- Cloudflare Turnstile (anti-spam)
- Rate limiting (5 request/jam per IP)
- Honeypot field
- Upload dokumen ke Google Drive (max 5MB/file)
- Auto-generate No Registrasi
- Notifikasi WA otomatis

### WhatsApp Bot
- Auto-reply pertanyaan umum (FAQ)
- Cek status pengajuan: `STATUS MED-20260405-001`
- Info syarat, alur, layanan
- Notifikasi otomatis saat pengajuan baru & update status

### Admin Dashboard
- Tabel pengajuan dengan filter & search
- Update status (Menunggu → Diverifikasi → Diproses → Selesai/Ditolak)
- Export laporan bulanan (CSV)
- Sync Knowledge Base ke Cloudflare KV
- Auto-refresh setiap 30 detik

## 🔐 Keamanan

- Turnstile CAPTCHA di form
- Rate limiting via Cloudflare KV
- Honeypot field untuk bot detection
- Validasi file (tipe & ukuran)
- Google Service Account authentication
- File Drive di-set public link hanya untuk file yang diupload

## 📝 Pengetahuan Bot (Knowledge Base)

Isi tab `KnowledgeBase` di Google Sheet:
| ID_Knowledge | Keywords | Jawaban | Kategori | Is_Active |
|--------------|----------|---------|----------|-----------|
| 1 | jam, buka, operasional | Layanan kami buka Senin-Jumat, 08.00-16.00 WIB | Info Umum | TRUE |

Kemudian klik **Sync Knowledge** di Dashboard Admin.

## ⚠️ Catatan Penting

- Pengiriman dokumen via email diproses setelah **surat kuasa basah (asli)** diterima oleh RS
- Bot WA menggunakan `whatsapp-web.js` (tidak resmi) - gunakan dengan risiko sendiri
- Untuk production, pertimbangkan WhatsApp Cloud API (Meta resmi)
