const API_URL = 'https://medinfo-api.broianaja.workers.dev';

let allData = [];

// ==========================================
// LOAD DATA
// ==========================================
async function loadData() {
  const search = document.getElementById('searchInput').value.trim();
  const status = document.getElementById('statusFilter').value;

  document.getElementById('tableContent').innerHTML = '<div class="loading">Memuat data...</div>';

  try {
    let url = `${API_URL}/api/admin/pengajuan?`;
    if (search) url += `search=${encodeURIComponent(search)}&`;
    if (status) url += `status=${encodeURIComponent(status)}`;

    const res = await fetch(url);
    const result = await res.json();

    if (!result.success) throw new Error('Gagal memuat data');

    allData = result.data;
    updateStats(result.data);
    renderTable(result.data);

    document.getElementById('lastUpdate').textContent = `Update: ${new Date().toLocaleTimeString('id-ID')}`;
  } catch (error) {
    document.getElementById('tableContent').innerHTML = `<div class="loading" style="color:#dc3545;">Error: ${error.message}</div>`;
  }
}

// ==========================================
// UPDATE STATS
// ==========================================
function updateStats(data) {
  const counts = { Menunggu: 0, Diverifikasi: 0, Diproses: 0, Selesai: 0, Ditolak: 0 };
  data.forEach(row => {
    if (counts.hasOwnProperty(row.Status)) {
      counts[row.Status]++;
    }
  });

  document.getElementById('statMenunggu').textContent = counts.Menunggu;
  document.getElementById('statDiproses').textContent = counts.Diproses + counts.Diverifikasi;
  document.getElementById('statSelesai').textContent = counts.Selesai;
  document.getElementById('statDitolak').textContent = counts.Ditolak;
}

// ==========================================
// RENDER TABLE
// ==========================================
function renderTable(data) {
  if (data.length === 0) {
    document.getElementById('tableContent').innerHTML = '<div class="loading">Tidak ada data</div>';
    return;
  }

  let html = `<table>
    <thead>
      <tr>
        <th>No Reg</th>
        <th>Tanggal</th>
        <th>Pasien</th>
        <th>Asuransi</th>
        <th>Jenis</th>
        <th>Status</th>
        <th>Prioritas</th>
        <th>Aksi</th>
      </tr>
    </thead>
    <tbody>`;

  for (const row of data) {
    const statusClass = `status-${row.Status.toLowerCase()}`;
    html += `<tr>
      <td><strong>${row.No_Registrasi}</strong></td>
      <td>${formatDate(row.Tgl_Pengajuan)}</td>
      <td>${row.Nama_Pasien}</td>
      <td>${row.Nama_Asuransi}</td>
      <td>${row.Jenis_Klaim}</td>
      <td><span class="status-badge ${statusClass}">${row.Status}</span></td>
      <td>${row.Prioritas}</td>
      <td>
        <button class="action-btn btn-view" onclick="viewDetail('${row.No_Registrasi}')"><i class="fas fa-eye"></i></button>
        <button class="action-btn btn-edit" onclick="openModal('${row.No_Registrasi}', '${row.Status}')"><i class="fas fa-edit"></i></button>
      </td>
    </tr>`;
  }

  html += '</tbody></table>';
  document.getElementById('tableContent').innerHTML = html;
}

// ==========================================
// MODAL
// ==========================================
function openModal(noReg, currentStatus) {
  document.getElementById('modalNoReg').value = noReg;
  document.getElementById('modalNoRegDisplay').value = noReg;
  document.getElementById('modalStatus').value = currentStatus;
  document.getElementById('modalAdmin').value = '';
  document.getElementById('modalAlasan').value = '';
  document.getElementById('modalCatatan').value = '';
  document.getElementById('updateModal').classList.add('active');
}

function closeModal() {
  document.getElementById('updateModal').classList.remove('active');
}

async function saveStatus() {
  const noReg = document.getElementById('modalNoReg').value;
  const status = document.getElementById('modalStatus').value;
  const admin = document.getElementById('modalAdmin').value.trim();
  const alasan = document.getElementById('modalAlasan').value.trim();
  const catatan = document.getElementById('modalCatatan').value.trim();

  if (!admin) {
    alert('Nama admin verifikator wajib diisi');
    return;
  }

  if (status === 'Ditolak' && !alasan) {
    alert('Alasan penolakan wajib diisi');
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/admin/update-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        no_registrasi: noReg,
        status,
        admin_verifikator: admin,
        alasan_penolakan: alasan,
        catatan_internal: catatan,
      }),
    });

    const result = await res.json();
    if (!result.success) throw new Error(result.error);

    alert('Status berhasil diupdate');
    closeModal();
    loadData();
  } catch (error) {
    alert(`Error: ${error.message}`);
  }
}

// ==========================================
// VIEW DETAIL
// ==========================================
function viewDetail(noReg) {
  const row = allData.find(r => r.No_Registrasi === noReg);
  if (!row) return;

  let detail = `No Registrasi: ${row.No_Registrasi}\n`;
  detail += `Tanggal: ${formatDate(row.Tgl_Pengajuan)}\n`;
  detail += `Pasien: ${row.Nama_Pasien}\n`;
  detail += `Tgl Lahir: ${row.Tgl_Lahir_Pasien}\n`;
  detail += `No RM: ${row.No_RM}\n`;
  detail += `Tipe Pengaju: ${row.Tipe_Pengaju}\n`;
  detail += `Nama Pengaju: ${row.Nama_Pengaju}\n`;
  detail += `No WA: ${row.No_WA}\n`;
  detail += `Email: ${row.Email}\n`;
  detail += `Asuransi: ${row.Nama_Asuransi}\n`;
  detail += `No Polis: ${row.No_Polis}\n`;
  detail += `Jenis Klaim: ${row.Jenis_Klaim}\n`;
  detail += `Keperluan: ${row.Keperluan}\n`;
  detail += `Periode: ${row.Periode_Mulai} s/d ${row.Periode_Selesai}\n`;
  detail += `Dokter: ${row.Nama_Dokter}\n`;
  detail += `Status: ${row.Status}\n`;
  detail += `Prioritas: ${row.Prioritas}\n`;
  detail += `Catatan User: ${row.Catatan_User}\n`;
  detail += `Verifikator: ${row.Admin_Verifikator}\n`;
  detail += `Alasan Penolakan: ${row.Alasan_Penolakan}\n`;
  detail += `Catatan Internal: ${row.Catatan_Internal}\n`;

  alert(detail);
}

// ==========================================
// EXPORT CSV
// ==========================================
async function exportCSV() {
  const month = prompt('Export bulan (format: YYYY-MM), kosongkan untuk semua:', new Date().toISOString().slice(0, 7));

  try {
    let url = `${API_URL}/api/admin/export?`;
    if (month) url += `month=${encodeURIComponent(month)}`;

    const res = await fetch(url);
    const blob = await res.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `laporan_${month || 'semua'}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    alert(`Error export: ${error.message}`);
  }
}

// ==========================================
// SYNC KNOWLEDGE
// ==========================================
async function syncKnowledge() {
  if (!confirm('Sync Knowledge Base dari Google Sheet ke KV?')) return;

  try {
    const res = await fetch(`${API_URL}/api/sync-knowledge`, { method: 'POST' });
    const result = await res.json();
    alert(`Sync berhasil! ${result.synced} entries disinkronkan.`);
  } catch (error) {
    alert(`Error sync: ${error.message}`);
  }
}

// ==========================================
// HELPER
// ==========================================
function formatDate(dateStr) {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

// ==========================================
// INIT
// ==========================================
document.addEventListener('DOMContentLoaded', loadData);

// Auto refresh every 30 seconds
setInterval(loadData, 30000);
