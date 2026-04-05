// ==========================================
// MEDINFO API - Cloudflare Worker
// ==========================================

const SHEET_ID = '1CvRVP2nBRPdyiZiewPfTx0aEQnnZTPphoh2YiQNDATw';
const DRIVE_FOLDER_ID = '18hqD5UPyoZAwLI3dWpXxE9UxBsmdylMg';
const TURNSTILE_SITE_KEY = '0x4AAAAAAC08eDQutuUxHmIZ';

const PENGUJUAN_SHEET_NAME = 'Pengajuan';
const DOKUMEN_SHEET_NAME = 'Dokumen';
const KNOWLEDGE_SHEET_NAME = 'KnowledgeBase';

// ==========================================
// MAIN HANDLER
// ==========================================
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      if (path === '/api/submit' && request.method === 'POST') {
        return await handleFormSubmit(request, env, corsHeaders);
      }
      if (path === '/api/status' && request.method === 'GET') {
        return await checkStatus(url.searchParams.get('no_reg'), env, corsHeaders);
      }
      if (path === '/api/sync-knowledge' && request.method === 'POST') {
        return await syncKnowledgeToKV(env, corsHeaders);
      }
      if (path === '/api/whatsapp' && request.method === 'POST') {
        return await handleWhatsAppWebhook(request, env, corsHeaders);
      }
      if (path === '/api/admin/pengajuan' && request.method === 'GET') {
        return await getAllPengajuan(env, url.searchParams, corsHeaders);
      }
      if (path === '/api/admin/update-status' && request.method === 'POST') {
        return await updateStatus(request, env, corsHeaders);
      }
      if (path === '/api/admin/export' && request.method === 'GET') {
        return await exportLaporan(env, url.searchParams, corsHeaders);
      }

      return new Response('MedInfo API Running', { headers: corsHeaders });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
  }
};

// ==========================================
// GOOGLE AUTH - Service Account JWT
// ==========================================
async function getGoogleAuthToken(saKeyJson) {
  const saKey = JSON.parse(saKeyJson);
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 3600;

  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: saKey.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive',
    aud: 'https://oauth2.googleapis.com/token',
    exp: exp,
    iat: now,
  };

  const encodedHeader = btoaUrl(JSON.stringify(header));
  const encodedClaim = btoaUrl(JSON.stringify(claimSet));
  const signingInput = `${encodedHeader}.${encodedClaim}`;

  const privateKey = saKey.private_key;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToBinary(privateKey),
    { name: 'RSASSA-PKCS1-V1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('RSASSA-PKCS1-V1_5', key, new TextEncoder().encode(signingInput));
  const encodedSig = btoaUrl(new Uint8Array(signature));
  const jwt = `${signingInput}.${encodedSig}`;

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  const data = await tokenResponse.json();
  return data.access_token;
}

function btoaUrl(str) {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToBinary(pem) {
  const base64 = pem
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

// ==========================================
// GOOGLE SHEETS HELPERS
// ==========================================
async function sheetsGet(accessToken, range) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${range}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Sheets GET error: ${res.status}`);
  return res.json();
}

async function sheetsAppend(accessToken, range, values) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${range}:append?valueInputOption=RAW`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values }),
  });
  if (!res.ok) throw new Error(`Sheets APPEND error: ${res.status}`);
  return res.json();
}

async function sheetsUpdate(accessToken, range, values) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${range}?valueInputOption=RAW`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values }),
  });
  if (!res.ok) throw new Error(`Sheets UPDATE error: ${res.status}`);
  return res.json();
}

// ==========================================
// GOOGLE DRIVE UPLOAD
// ==========================================
async function createDriveFolder(accessToken, folderName, parentFolderId) {
  const metadata = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
    parents: [parentFolderId],
  };
  const res = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });
  if (!res.ok) throw new Error(`Drive create folder error: ${res.status}`);
  return res.json();
}

async function uploadFileToDrive(accessToken, fileName, mimeType, fileBuffer, folderId) {
  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([fileBuffer], { type: mimeType }));

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Drive upload error: ${res.status}`);
  return res.json();
}

async function makeFilePublic(accessToken, fileId) {
  const permission = { role: 'reader', type: 'anyone' };
  await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(permission),
  });
}

// ==========================================
// FORM SUBMISSION HANDLER
// ==========================================
async function handleFormSubmit(request, env, corsHeaders) {
  const formData = await request.formData();
  const turnstileToken = formData.get('cf-turnstile-response');

  if (!await validateTurnstile(turnstileToken, env)) {
    return new Response(JSON.stringify({ error: 'Validasi CAPTCHA gagal' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const ip = request.headers.get('CF-Connecting-IP');
  if (await isRateLimited(ip, env)) {
    return new Response(JSON.stringify({ error: 'Terlalu banyak percobaan. Tunggu beberapa saat.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const noReg = generateNoReg();
  const now = new Date().toISOString();

  // Honeypot check
  if (formData.get('website_url')) {
    return new Response(JSON.stringify({ error: 'Request ditolak' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Authenticate Google
  const accessToken = await getGoogleAuthToken(env.GOOGLE_SA_KEY);

  // Create folder for this submission
  const folderResult = await createDriveFolder(accessToken, noReg, DRIVE_FOLDER_ID);
  const submissionFolderId = folderResult.id;

  // Upload files
  const fileUrls = {};
  const fileFields = [
    { key: 'ktp_pasien', jenis: 'KTP Pasien' },
    { key: 'ktp_pemberi_kuasa', jenis: 'KTP Pemberi Kuasa' },
    { key: 'form_asuransi', jenis: 'Form Asuransi' },
    { key: 'surat_kuasa', jenis: 'Surat Kuasa' },
  ];

  const dokumenRows = [];

  for (const field of fileFields) {
    const file = formData.get(field.key);
    if (file && file.size > 0) {
      // Validate file
      if (file.size > 5 * 1024 * 1024) {
        return new Response(JSON.stringify({ error: `File ${field.key} melebihi 5MB` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        return new Response(JSON.stringify({ error: `File ${field.key} harus PDF, JPG, atau PNG` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const buffer = await file.arrayBuffer();
      const uploadResult = await uploadFileToDrive(accessToken, file.name, file.type, buffer, submissionFolderId);
      await makeFilePublic(accessToken, uploadResult.id);

      const fileUrl = uploadResult.webViewLink || `https://drive.google.com/file/d/${uploadResult.id}/view`;
      fileUrls[field.key] = fileUrl;

      const docId = `DOC-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      dokumenRows.push([docId, noReg, field.jenis, fileUrl, file.name, now]);
    }
  }

  // Check for multiple "dokumen_lainnya" files
  const otherFiles = formData.getAll('dokumen_lainnya');
  for (const file of otherFiles) {
    if (file && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) continue;
      const buffer = await file.arrayBuffer();
      const uploadResult = await uploadFileToDrive(accessToken, file.name, file.type, buffer, submissionFolderId);
      await makeFilePublic(accessToken, uploadResult.id);
      const fileUrl = uploadResult.webViewLink || `https://drive.google.com/file/d/${uploadResult.id}/view`;
      const docId = `DOC-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      dokumenRows.push([docId, noReg, 'Lainnya', fileUrl, file.name, now]);
    }
  }

  // Save to Pengajuan sheet
  const pengajuanRow = [[
    noReg,
    now,
    formData.get('nama_pasien') || '',
    formData.get('tgl_lahir_pasien') || '',
    formData.get('no_rm') || '',
    formData.get('tipe_pengaju') || '',
    formData.get('nama_pengaju') || '',
    formData.get('no_hp_pengaju') || '',
    formData.get('no_wa') || '',
    formData.get('email') || '',
    formData.get('nama_asuransi') || '',
    formData.get('no_polis') || '',
    formData.get('jenis_klaim') || '',
    formData.get('keperluan') || '',
    formData.get('periode_mulai') || '',
    formData.get('periode_selesai') || '',
    formData.get('nama_dokter') || '',
    'Menunggu',
    formData.get('prioritas') || 'Normal',
    formData.get('catatan_user') || '',
    '',
    '',
    '',
    '',
    '',
  ]];

  await sheetsAppend(accessToken, `${PENGUJUAN_SHEET_NAME}!A:Y`, pengajuanRow);

  // Save documents to Dokumen sheet
  if (dokumenRows.length > 0) {
    await sheetsAppend(accessToken, `${DOKUMEN_SHEET_NAME}!A:F`, dokumenRows);
  }

  // Send WA notifications
  const userPhone = formData.get('no_wa') || formData.get('no_hp_pengaju');
  const namaPasien = formData.get('nama_pasien');

  try {
    await sendWANotification(userPhone, noReg, namaPasien, 'user', env);
  } catch (e) {
    console.error('WA user notification failed:', e);
  }

  try {
    await sendWANotification(env.ADMIN_WA, noReg, namaPasien, 'admin', env);
  } catch (e) {
    console.error('WA admin notification failed:', e);
  }

  return new Response(JSON.stringify({
    success: true,
    no_registrasi: noReg,
    message: 'Pengajuan berhasil dikirim. Pengiriman dokumen via email diproses setelah surat kuasa basah (asli) diterima oleh RS.',
  }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ==========================================
// STATUS CHECK
// ==========================================
async function checkStatus(noReg, env, corsHeaders) {
  if (!noReg) {
    return new Response(JSON.stringify({ error: 'No registrasi diperlukan' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const accessToken = await getGoogleAuthToken(env.GOOGLE_SA_KEY);
  const data = await sheetsGet(accessToken, `${PENGUJUAN_SHEET_NAME}!A:Y`);
  const rows = data.values || [];

  // Find matching row (column A = No_Registrasi)
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === noReg) {
      return new Response(JSON.stringify({
        success: true,
        no_registrasi: noReg,
        nama_pasien: rows[i][2] || '',
        status: rows[i][17] || 'Menunggu',
        tgl_pengajuan: rows[i][1] || '',
        admin_verifikator: rows[i][20] || '',
        catatan_internal: rows[i][23] || '',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }

  return new Response(JSON.stringify({ error: 'No registrasi tidak ditemukan' }), {
    status: 404,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ==========================================
// SYNC KNOWLEDGE TO KV
// ==========================================
async function syncKnowledgeToKV(env, corsHeaders) {
  const kv = env.MEDINFO_KV;
  if (!kv) {
    return new Response(JSON.stringify({ error: 'KV not configured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const accessToken = await getGoogleAuthToken(env.GOOGLE_SA_KEY);
  const data = await sheetsGet(accessToken, `${KNOWLEDGE_SHEET_NAME}!A:E`);
  const rows = data.values || [];

  let synced = 0;

  for (let i = 1; i < rows.length; i++) {
    const id = rows[i][0];
    const keywords = rows[i][1];
    const jawaban = rows[i][2];
    const isActive = rows[i][4];

    if (id && keywords && isActive !== 'FALSE' && isActive !== 'false') {
      await kv.put(`kb_${id}`, JSON.stringify({ keywords: keywords.split(',').map(k => k.trim().toLowerCase()), jawaban }));
      synced++;
    }
  }

  return new Response(JSON.stringify({ success: true, synced, message: `${synced} knowledge entries synced` }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ==========================================
// ADMIN: GET ALL PENGAJUAN
// ==========================================
async function getAllPengajuan(env, params, corsHeaders) {
  const accessToken = await getGoogleAuthToken(env.GOOGLE_SA_KEY);
  const data = await sheetsGet(accessToken, `${PENGUJUAN_SHEET_NAME}!A:Y`);

  const headers = ['No_Registrasi', 'Tgl_Pengajuan', 'Nama_Pasien', 'Tgl_Lahir_Pasien', 'No_RM', 'Tipe_Pengaju', 'Nama_Pengaju', 'No_HP_Pengaju', 'No_WA', 'Email', 'Nama_Asuransi', 'No_Polis', 'Jenis_Klaim', 'Keperluan', 'Periode_Mulai', 'Periode_Selesai', 'Nama_Dokter', 'Status', 'Prioritas', 'Catatan_User', 'Admin_Verifikator', 'Tgl_Verifikasi', 'Alasan_Penolakan', 'Catatan_Internal', 'Tgl_Selesai'];

  const rows = data.values || [];
  const result = [];

  for (let i = 1; i < rows.length; i++) {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = rows[i][idx] || '';
    });
    result.push(obj);
  }

  // Filter by status if provided
  const statusFilter = params.get('status');
  const search = params.get('search');

  let filtered = result;
  if (statusFilter) {
    filtered = filtered.filter(r => r.Status === statusFilter);
  }
  if (search) {
    const s = search.toLowerCase();
    filtered = filtered.filter(r =>
      r.No_Registrasi.toLowerCase().includes(s) ||
      r.Nama_Pasien.toLowerCase().includes(s) ||
      r.No_WA.includes(s) ||
      r.Email.toLowerCase().includes(s)
    );
  }

  return new Response(JSON.stringify({ success: true, data: filtered, total: filtered.length }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ==========================================
// ADMIN: UPDATE STATUS
// ==========================================
async function updateStatus(request, env, corsHeaders) {
  const body = await request.json();
  const { no_registrasi, status, admin_verifikator, alasan_penolakan, catatan_internal } = body;

  if (!no_registrasi || !status) {
    return new Response(JSON.stringify({ error: 'no_registrasi dan status wajib diisi' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const accessToken = await getGoogleAuthToken(env.GOOGLE_SA_KEY);
  const data = await sheetsGet(accessToken, `${PENGUJUAN_SHEET_NAME}!A:Y`);
  const rows = data.values || [];

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === no_registrasi) {
      const now = new Date().toISOString();
      const updates = [];

      // Column R (index 17) = Status
      updates.push({ range: `${PENGUJUAN_SHEET_NAME}!R${i + 1}`, values: [[status]] });
      // Column U (index 20) = Admin Verifikator
      if (admin_verifikator) {
        updates.push({ range: `${PENGUJUAN_SHEET_NAME}!U${i + 1}`, values: [[admin_verifikator]] });
      }
      // Column W (index 22) = Alasan Penolakan
      if (alasan_penolakan) {
        updates.push({ range: `${PENGUJUAN_SHEET_NAME}!W${i + 1}`, values: [[alasan_penolakan]] });
      }
      // Column X (index 23) = Catatan Internal
      if (catatan_internal) {
        updates.push({ range: `${PENGUJUAN_SHEET_NAME}!X${i + 1}`, values: [[catatan_internal]] });
      }
      // Column T (index 19) = Tgl Verifikasi
      updates.push({ range: `${PENGUJUAN_SHEET_NAME}!V${i + 1}`, values: [[now]] });

      // If status is Selesai, set Tgl_Selesai
      if (status === 'Selesai') {
        updates.push({ range: `${PENGUJUAN_SHEET_NAME}!Y${i + 1}`, values: [[now]] });
      }

      for (const update of updates) {
        await sheetsUpdate(accessToken, update.range, update.values);
      }

      return new Response(JSON.stringify({ success: true, message: 'Status berhasil diupdate' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }

  return new Response(JSON.stringify({ error: 'No registrasi tidak ditemukan' }), {
    status: 404,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ==========================================
// ADMIN: EXPORT LAPORAN
// ==========================================
async function exportLaporan(env, params, corsHeaders) {
  const accessToken = await getGoogleAuthToken(env.GOOGLE_SA_KEY);
  const data = await sheetsGet(accessToken, `${PENGUJUAN_SHEET_NAME}!A:Y`);
  const rows = data.values || [];

  const headers = rows[0] || ['No_Registrasi', 'Tgl_Pengajuan', 'Nama_Pasien', 'Tgl_Lahir_Pasien', 'No_RM', 'Tipe_Pengaju', 'Nama_Pengaju', 'No_HP_Pengaju', 'No_WA', 'Email', 'Nama_Asuransi', 'No_Polis', 'Jenis_Klaim', 'Keperluan', 'Periode_Mulai', 'Periode_Selesai', 'Nama_Dokter', 'Status', 'Prioritas', 'Catatan_User', 'Admin_Verifikator', 'Tgl_Verifikasi', 'Alasan_Penolakan', 'Catatan_Internal', 'Tgl_Selesai'];

  // Filter by month if provided
  const month = params.get('month'); // YYYY-MM
  let filteredRows = rows.slice(1);

  if (month) {
    filteredRows = filteredRows.filter(r => r[1] && r[1].startsWith(month));
  }

  // Build CSV
  const csvRows = [headers.join(',')];
  for (const row of filteredRows) {
    const csvRow = row.map(cell => {
      const val = cell || '';
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    });
    csvRows.push(csvRow.join(','));
  }

  const csvContent = csvRows.join('\n');
  const filename = `laporan_${month || 'semua'}_${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csvContent, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

// ==========================================
// WHATSAPP WEBHOOK HANDLER
// ==========================================
async function handleWhatsAppWebhook(request, env, corsHeaders) {
  const body = await request.json();

  // This is for WhatsApp Cloud API webhook
  // If using whatsapp-web.js, this endpoint is not needed
  return new Response(JSON.stringify({ status: 'ok' }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ==========================================
// WA NOTIFICATION (for WA Bot integration)
// ==========================================
async function sendWANotification(phone, noReg, namaPasien, type, env) {
  // This sends a notification to the WA Bot server
  // The WA Bot should have an endpoint to receive this
  if (!env.WA_BOT_URL) return;

  const message = type === 'user'
    ? `Terima kasih ${namaPasien}! Pengajuan Anda berhasil dikirim.\n\nNo Registrasi: *${noReg}*\nStatus: Menunggu Verifikasi\n\nPengiriman dokumen via email diproses setelah surat kuasa basah (asli) diterima oleh RS.\n\nUntuk cek status, ketik: STATUS ${noReg}`
    : `🔔 *Pengajuan Baru*\n\nNo Reg: ${noReg}\nPasien: ${namaPasien}\nStatus: Menunggu Verifikasi\n\nSilakan verifikasi di dashboard admin.`;

  await fetch(`${env.WA_BOT_URL}/api/send-message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, message }),
  });
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================
function generateNoReg() {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 900 + 100);
  return `MED-${dateStr}-${random}`;
}

async function validateTurnstile(token, env) {
  if (!token) return false;

  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: TURNSTILE_SECRET,
      response: token,
    }),
  });
  const data = await response.json();
  return data.success;
}

async function isRateLimited(ip, env) {
  const kv = env.MEDINFO_KV;
  if (!kv || !ip) return false;

  const key = `rate_${ip}`;
  const count = await kv.get(key);

  if (count && parseInt(count) >= 5) return true;

  if (count) {
    await kv.put(key, (parseInt(count) + 1).toString(), { expirationTtl: 3600 });
  } else {
    await kv.put(key, '1', { expirationTtl: 3600 });
  }
  return false;
}
