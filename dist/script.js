const API_URL = 'https://medinfo-api.broianaja.workers.dev';

let currentStep = 1;
const totalSteps = 4;

// ==========================================
// STEP NAVIGATION
// ==========================================
function nextStep(step) {
  if (!validateStep(step)) return;

  document.getElementById(`step${step}`).classList.remove('active');
  document.getElementById(`step${step + 1}`).classList.add('active');

  // Update progress bar
  document.querySelector(`.step[data-step="${step}"]`).classList.remove('active');
  document.querySelector(`.step[data-step="${step}"]`).classList.add('completed');
  document.querySelector(`.step[data-step="${step + 1}"]`).classList.add('active');

  currentStep = step + 1;

  if (currentStep === 4) {
    buildReview();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function prevStep(step) {
  document.getElementById(`step${step}`).classList.remove('active');
  document.getElementById(`step${step - 1}`).classList.add('active');

  document.querySelector(`.step[data-step="${step}"]`).classList.remove('active');
  document.querySelector(`.step[data-step="${step - 1}"]`).classList.remove('completed');
  document.querySelector(`.step[data-step="${step - 1}"]`).classList.add('active');

  currentStep = step - 1;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// VALIDATION
// ==========================================
function validateStep(step) {
  if (step === 1) {
    const nama = document.getElementById('nama_pasien').value.trim();
    const tglLahir = document.getElementById('tgl_lahir_pasien').value;
    const tipe = document.getElementById('tipe_pengaju').value;
    const noWa = document.getElementById('no_wa').value.trim();
    const email = document.getElementById('email').value.trim();

    if (!nama || !tglLahir || !tipe || !noWa || !email) {
      alert('Mohon lengkapi semua field yang wajib diisi (*)');
      return false;
    }

    if (tipe !== 'Pasien Sendiri') {
      const namaPengaju = document.getElementById('nama_pengaju').value.trim();
      const noHpPengaju = document.getElementById('no_hp_pengaju').value.trim();
      if (!namaPengaju || !noHpPengaju) {
        alert('Mohon lengkapi data pengaju');
        return false;
      }
    }

    if (!isValidEmail(email)) {
      alert('Format email tidak valid');
      return false;
    }
  }

  if (step === 2) {
    const asuransi = document.getElementById('nama_asuransi').value.trim();
    const jenisKlaim = document.getElementById('jenis_klaim').value;
    const keperluan = document.getElementById('keperluan').value;
    const prioritas = document.getElementById('prioritas').value;

    if (!asuransi || !jenisKlaim || !keperluan || !prioritas) {
      alert('Mohon lengkapi semua field yang wajib diisi (*)');
      return false;
    }

    if (jenisKlaim === 'Klaim' && !document.getElementById('no_polis').value.trim()) {
      alert('No Polis wajib diisi untuk jenis klaim');
      return false;
    }

    if ((jenisKlaim === 'RI' || jenisKlaim === 'RJ') &&
        (!document.getElementById('periode_mulai').value || !document.getElementById('periode_selesai').value)) {
      alert('Periode rawatan wajib diisi untuk jenis RI/RJ');
      return false;
    }
  }

  if (step === 3) {
    const ktpPasien = document.getElementById('ktp_pasien').files[0];
    const suratKuasa = document.getElementById('surat_kuasa').files[0];

    if (!ktpPasien) {
      alert('KTP Pasien wajib diupload');
      return false;
    }

    if (!suratKuasa) {
      alert('Surat Kuasa wajib diupload');
      return false;
    }

    // Validate file sizes
    const files = [ktpPasien, suratKuasa];
    const ktpPemberi = document.getElementById('ktp_pemberi_kuasa').files[0];
    if (ktpPemberi) files.push(ktpPemberi);
    const formAsuransi = document.getElementById('form_asuransi').files[0];
    if (formAsuransi) files.push(formAsuransi);

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        alert(`File ${file.name} melebihi batas 5MB`);
        return false;
      }
    }
  }

  return true;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ==========================================
// CONDITIONAL FIELDS
// ==========================================
document.getElementById('tipe_pengaju').addEventListener('change', function () {
  const isNotPasien = this.value !== 'Pasien Sendiri' && this.value !== '';
  document.getElementById('nama_pengaju_group').classList.toggle('hidden', !isNotPasien);
  document.getElementById('no_hp_pengaju_group').classList.toggle('hidden', !isNotPasien);
  document.getElementById('ktp_pemberi_kuasa_group').classList.toggle('hidden', !isNotPasien);

  if (isNotPasien) {
    document.getElementById('nama_pengaju').required = true;
    document.getElementById('no_hp_pengaju').required = true;
  } else {
    document.getElementById('nama_pengaju').required = false;
    document.getElementById('no_hp_pengaju').required = false;
  }
});

document.getElementById('jenis_klaim').addEventListener('change', function () {
  const isRIRJ = this.value === 'RI' || this.value === 'RJ';
  document.getElementById('periode_group').classList.toggle('hidden', !isRIRJ);

  if (isRIRJ) {
    document.getElementById('periode_mulai').required = true;
    document.getElementById('periode_selesai').required = true;
  } else {
    document.getElementById('periode_mulai').required = false;
    document.getElementById('periode_selesai').required = false;
  }
});

document.getElementById('keperluan').addEventListener('change', function () {
  const isKlaim = this.value === 'Klaim';
  document.getElementById('no_polis_group').classList.toggle('hidden', !isKlaim);

  if (isKlaim) {
    document.getElementById('no_polis').required = true;
  } else {
    document.getElementById('no_polis').required = false;
  }
});

// ==========================================
// PHONE FORMAT
// ==========================================
document.getElementById('no_wa').addEventListener('blur', function () {
  this.value = formatPhone(this.value);
});

document.getElementById('no_hp_pengaju').addEventListener('blur', function () {
  this.value = formatPhone(this.value);
});

function formatPhone(phone) {
  phone = phone.replace(/\D/g, '');
  if (phone.startsWith('0')) {
    phone = '62' + phone.slice(1);
  } else if (!phone.startsWith('62')) {
    phone = '62' + phone;
  }
  return '+' + phone;
}

// ==========================================
// REVIEW
// ==========================================
function buildReview() {
  const form = document.getElementById('pengajuanForm');
  const formData = new FormData(form);

  const fields = [
    { label: 'Nama Pasien', key: 'nama_pasien' },
    { label: 'Tgl Lahir', key: 'tgl_lahir_pasien' },
    { label: 'No RM', key: 'no_rm' },
    { label: 'Tipe Pengaju', key: 'tipe_pengaju' },
    { label: 'Nama Pengaju', key: 'nama_pengaju' },
    { label: 'No WA', key: 'no_wa' },
    { label: 'Email', key: 'email' },
    { label: 'Asuransi', key: 'nama_asuransi' },
    { label: 'Jenis Klaim', key: 'jenis_klaim' },
    { label: 'Keperluan', key: 'keperluan' },
    { label: 'No Polis', key: 'no_polis' },
    { label: 'Periode', key: 'periode_mulai', suffix: (fd) => fd.get('periode_selesai') ? ` s/d ${fd.get('periode_selesai')}` : '' },
    { label: 'Dokter', key: 'nama_dokter' },
    { label: 'Prioritas', key: 'prioritas' },
    { label: 'Catatan', key: 'catatan_user' },
  ];

  let html = '';
  for (const f of fields) {
    let val = formData.get(f.key) || '-';
    if (f.suffix) val += f.suffix(formData);
    if (val === '-' || val === '') continue;
    html += `<div class="review-item"><span class="review-label">${f.label}</span><span class="review-value">${val}</span></div>`;
  }

  // Files
  const fileFields = ['ktp_pasien', 'surat_kuasa', 'ktp_pemberi_kuasa', 'form_asuransi'];
  for (const key of fileFields) {
    const file = document.getElementById(key).files[0];
    if (file) {
      html += `<div class="review-item"><span class="review-label">${key.replace(/_/g, ' ').toUpperCase()}</span><span class="review-value">${file.name}</span></div>`;
    }
  }

  const otherFiles = document.getElementById('dokumen_lainnya').files;
  if (otherFiles.length > 0) {
    const names = Array.from(otherFiles).map(f => f.name).join(', ');
    html += `<div class="review-item"><span class="review-label">DOKUMEN LAINNYA</span><span class="review-value">${names}</span></div>`;
  }

  document.getElementById('reviewContent').innerHTML = html;
}

// ==========================================
// FORM SUBMISSION
// ==========================================
document.getElementById('pengajuanForm').addEventListener('submit', async function (e) {
  e.preventDefault();

  const submitBtn = document.getElementById('submitBtn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Mengirim...';

  document.getElementById('loadingOverlay').classList.add('active');

  try {
    const formData = new FormData(this);

    const response = await fetch(`${API_URL}/api/submit`, {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Gagal mengirim pengajuan');
    }

    // Show success
    document.getElementById('step4').classList.remove('active');
    document.getElementById('stepSuccess').classList.add('active');
    document.getElementById('successNoReg').textContent = `No Registrasi: ${result.no_registrasi}`;

    // Reset progress bar
    document.querySelectorAll('.step').forEach(s => {
      s.classList.remove('active', 'completed');
    });

  } catch (error) {
    alert(`Error: ${error.message}`);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Kirim Pengajuan';
  } finally {
    document.getElementById('loadingOverlay').classList.remove('active');
  }
});

// ==========================================
// RESET FORM
// ==========================================
function resetForm() {
  document.getElementById('pengajuanForm').reset();
  document.getElementById('stepSuccess').classList.remove('active');
  document.getElementById('step1').classList.add('active');

  document.querySelectorAll('.step').forEach(s => s.classList.remove('active', 'completed'));
  document.querySelector('.step[data-step="1"]').classList.add('active');

  currentStep = 1;

  // Reset conditional fields
  document.getElementById('nama_pengaju_group').classList.add('hidden');
  document.getElementById('no_hp_pengaju_group').classList.add('hidden');
  document.getElementById('ktp_pemberi_kuasa_group').classList.add('hidden');
  document.getElementById('periode_group').classList.add('hidden');
  document.getElementById('no_polis_group').classList.add('hidden');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}
