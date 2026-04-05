require('dotenv').config();
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const API_URL = process.env.API_URL || 'https://medinfo-api.broianaja.workers.dev';
const ADMIN_PHONES = (process.env.ADMIN_PHONES || '').split(',').filter(p => p.trim());

// ==========================================
// WHATSAPP CLIENT
// ==========================================
const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  },
});

client.on('qr', (qr) => {
  console.log('📱 Scan QR Code ini dengan WhatsApp:');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('✅ WhatsApp Bot siap!');
});

client.on('disconnected', (reason) => {
  console.log('❌ Bot terputus:', reason);
});

// ==========================================
// INCOMING MESSAGE HANDLER
// ==========================================
client.on('message', async (msg) => {
  const chatId = msg.from;
  const body = msg.body.trim().toLowerCase();
  const senderName = msg._data.notifyName || 'User';

  console.log(`📨 Pesan dari ${senderName}: ${msg.body}`);

  // Ignore group messages
  if (msg.from.includes('@g.us')) return;

  // Command: STATUS <no_reg>
  if (body.startsWith('status')) {
    const noReg = body.replace('status', '').trim().toUpperCase();
    if (!noReg) {
      await reply(chatId, `Halo ${senderName}! 👋\n\nUntuk cek status, ketik:\n*STATUS <No Registrasi>*\n\nContoh: *STATUS MED-20260405-001*`);
      return;
    }

    try {
      const res = await axios.get(`${API_URL}/api/status?no_reg=${encodeURIComponent(noReg)}`);
      const data = res.data;

      if (data.success) {
        let statusEmoji = '⏳';
        if (data.status === 'Diverifikasi') statusEmoji = '✅';
        if (data.status === 'Diproses') statusEmoji = '🔄';
        if (data.status === 'Selesai') statusEmoji = '🎉';
        if (data.status === 'Ditolak') statusEmoji = '❌';

        let message = `${statusEmoji} *Status Pengajuan*\n\n`;
        message += `No Reg: *${data.no_registrasi}*\n`;
        message += `Pasien: ${data.nama_pasien}\n`;
        message += `Status: *${data.status}*\n`;
        message += `Tgl Pengajuan: ${data.tgl_pengajuan}\n`;

        if (data.admin_verifikator) {
          message += `Verifikator: ${data.admin_verifikator}\n`;
        }
        if (data.catatan_internal) {
          message += `\nCatatan: ${data.catatan_internal}\n`;
        }

        message += `\n💡 Pengiriman dokumen via email diproses setelah surat kuasa basah (asli) diterima oleh RS.`;

        await reply(chatId, message);
      } else {
        await reply(chatId, `❌ No registrasi *${noReg}* tidak ditemukan.\n\nPastikan nomor registrasi benar. Format: MED-YYYYMMDD-XXX`);
      }
    } catch (error) {
      console.error('Error checking status:', error.message);
      await reply(chatId, `⚠️ Terjadi kesalahan saat mengecek status. Silakan coba lagi nanti.`);
    }
    return;
  }

  // Command: INFO / HELP / MULAI
  if (['info', 'help', 'mulai', 'hai', 'halo', 'hello', 'hi', 'pagi', 'siang', 'sore', 'malam'].some(greeting => body.includes(greeting))) {
    const welcomeMessage = `Halo ${senderName}! 👋\n\nSelamat datang di *Layanan Informasi Medis*.\n\nSaya bisa membantu Anda untuk:\n\n` +
      `📋 *Pengajuan Informasi Medis*\nKlik link berikut untuk mengisi form:\n${process.env.FORM_URL || 'https://medinfo-form.netlify.app'}\n\n` +
      `🔍 *Cek Status Pengajuan*\nKetik: *STATUS <No Registrasi>*\nContoh: *STATUS MED-20260405-001*\n\n` +
      `📖 *Informasi Umum*\nKetik: *SYARAT*, *ALUR*, atau *INFO*\n\n` +
      `Silakan pilih menu di atas atau ketik pertanyaan Anda.`;

    await reply(chatId, welcomeMessage);
    return;
  }

  // Command: SYARAT
  if (body.includes('syarat')) {
    const syaratMessage = `📋 *Syarat Pengajuan Informasi Medis:*\n\n` +
      `1. KTP Pasien\n` +
      `2. Surat Kuasa (ditandatangani pasien)\n` +
      `3. KTP Pemberi Kuasa (jika bukan pasien sendiri)\n` +
      `4. Form Asuransi (jika diminta perusahaan)\n\n` +
      `⚠️ *Penting:*\nPengiriman dokumen via email diproses setelah surat kuasa basah (asli) diterima oleh RS.\n\n` +
      `📝 Isi form pengajuan di:\n${process.env.FORM_URL || 'https://medinfo-form.netlify.app'}`;

    await reply(chatId, syaratMessage);
    return;
  }

  // Command: ALUR
  if (body.includes('alur')) {
    const alurMessage = `🔄 *Alur Pengajuan:*\n\n` +
      `1️⃣ Isi form pengajuan online\n` +
      `2️⃣ Upload dokumen persyaratan\n` +
      `3️⃣ Terima No Registrasi via WA\n` +
      `4️⃣ Kirim surat kuasa basah (asli) ke RS\n` +
      `5️⃣ Admin verifikasi & proses\n` +
      `6️⃣ Dokumen dikirim via email\n\n` +
      `⏱️ Estimasi waktu:\n• Normal: 3-5 hari kerja\n• Urgent: 1-2 hari kerja\n\n` +
      `📝 Form: ${process.env.FORM_URL || 'https://medinfo-form.netlify.app'}`;

    await reply(chatId, alurMessage);
    return;
  }

  // Command: INFO
  if (body.includes('info')) {
    const infoMessage = `ℹ️ *Informasi Layanan:*\n\n` +
      `Layanan ini menyediakan permintaan informasi medis untuk keperluan:\n\n` +
      `• Klaim Asuransi\n` +
      `• Pengajuan Baru\n` +
      `• Update Polis\n` +
      `• Keperluan Pribadi\n` +
      `• Second Opinion\n\n` +
      `📧 Hasil dikirim via email\n` +
      `⚠️ Surat kuasa asli wajib diterima RS\n\n` +
      `📝 Form: ${process.env.FORM_URL || 'https://medinfo-form.netlify.app'}`;

    await reply(chatId, infoMessage);
    return;
  }

  // Default: Try Knowledge Base from KV
  try {
    const res = await axios.post(`${API_URL}/api/kb-search`, { query: body });
    if (res.data.success && res.data.answer) {
      await reply(chatId, res.data.answer);
      return;
    }
  } catch (e) {
    // KB not available, fall through
  }

  // Default response
  const defaultMessage = `Terima kasih atas pesan Anda. 😊\n\n` +
    `Saya bisa membantu:\n` +
    `• Ketik *MULAI* untuk info layanan\n` +
    `• Ketik *STATUS <No Reg>* untuk cek status\n` +
    `• Ketik *SYARAT* untuk lihat persyaratan\n` +
    `• Ketik *ALUR* untuk lihat alur pengajuan\n` +
    `• Ketik *INFO* untuk informasi umum\n\n` +
    `📝 Form pengajuan: ${process.env.FORM_URL || 'https://medinfo-form.netlify.app'}`;

  await reply(chatId, defaultMessage);
});

// ==========================================
// API ENDPOINT FOR NOTIFICATIONS
// ==========================================
app.post('/api/send-message', async (req, res) => {
  const { phone, message } = req.body;

  if (!phone || !message) {
    return res.status(400).json({ error: 'Phone and message required' });
  }

  try {
    // Format phone number
    let formattedPhone = phone.replace(/\D/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '62' + formattedPhone.slice(1);
    }
    if (!formattedPhone.startsWith('62')) {
      formattedPhone = '62' + formattedPhone;
    }

    const chatId = `${formattedPhone}@c.us`;
    await client.sendMessage(chatId, message);
    console.log(`✅ Pesan terkirim ke ${formattedPhone}`);
    res.json({ success: true });
  } catch (error) {
    console.error('Error sending message:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// HELPER
// ==========================================
async function reply(chatId, message) {
  try {
    await client.sendMessage(chatId, message);
  } catch (error) {
    console.error('Error replying:', error.message);
  }
}

// ==========================================
// START
// ==========================================
const PORT = process.env.PORT || 3000;

client.initialize();

app.listen(PORT, () => {
  console.log(`🌐 WA Bot API server running on port ${PORT}`);
  console.log(`📱 Scan QR di terminal untuk login WhatsApp`);
});
