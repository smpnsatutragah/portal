<script>
  const user = JSON.parse(localStorage.getItem("spenstra_user") || "null");
  if (!user) {
    alert("Silakan login terlebih dahulu di halaman utama!");
    window.location.href = "/";
  }

  document.getElementById("infoUser").textContent = `${user.nama_lengkap} (${user.role.toUpperCase()} • ${user.kelas_jabatan || "-"})`;
  let daftarUsers = [];
  let daftarNilai = [];
  let rawLeger = [];
  let modeEditAkunAktif = false;

  function toggleModeEditAkun() {
    modeEditAkunAktif = !modeEditAkunAktif;
    const btn = document.getElementById("btnToggleAksi");
    const th = document.getElementById("thAksi");
    if (modeEditAkunAktif) {
      btn.textContent = "🔓 Mode Reset/Hapus Aktif (Klik untuk Kunci Kembali)";
      btn.style.background = "#fef3c7";
      btn.style.borderColor = "#f59e0b";
      th.style.display = "table-cell";
    } else {
      btn.textContent = "🔒 Tombol Reset/Hapus Terkunci (Klik untuk Buka)";
      btn.style.background = "#e2e8f0";
      btn.style.borderColor = "#cbd5e1";
      th.style.display = "none";
    }
    renderTabel();
  }
let daftarPengumuman = [];

async function muatPengumumanAdmin() {
  if (user.role !== "admin" && user.role !== "staf") return;
  const res = await fetch("/api/pengumuman");
  const data = await res.json();
  if (data.success) {
    daftarPengumuman = data.items;
    const tbody = document.getElementById("tbodyPengumuman");
    if (daftarPengumuman.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#64748b;">Belum ada pengumuman.</td></tr>`;
      return;
    }
    tbody.innerHTML = daftarPengumuman.map(p => `
      <tr>
        <td style="white-space:nowrap;"><small>${p.tanggal}</small></td>
        <td><span class="badge" style="background:#dbeafe; color:#1e3a8a;">${p.kategori}</span></td>
        <td><strong>${p.judul}</strong><br><small style="color:#64748b;">${p.isi.substring(0, 90)}${p.isi.length > 90 ? "..." : ""}</small></td>
        <td style="white-space:nowrap;">
          <button onclick="editPengumuman(${p.id})" class="btn btn-warn">Edit</button>
          <button onclick="hapusPengumuman(${p.id})" class="btn btn-red">Hapus</button>
        </td>
      </tr>
    `).join("");
  }
}

function editPengumuman(id) {
  const p = daftarPengumuman.find(x => x.id === id);
  if (!p) return;
  document.getElementById("editPengumumanId").value = p.id;
  document.getElementById("inpJudulInfo").value = p.judul;
  document.getElementById("inpKategoriInfo").value = p.kategori;
  document.getElementById("inpIsiInfo").value = p.isi;
  document.getElementById("btnSimpanInfo").textContent = "Simpan Perubahan";
  document.getElementById("btnBatalEditInfo").style.display = "inline-block";
}

function resetFormPengumuman() {
  document.getElementById("editPengumumanId").value = "";
  document.getElementById("inpJudulInfo").value = "";
  document.getElementById("inpKategoriInfo").value = "Pengumuman";
  document.getElementById("inpIsiInfo").value = "";
  document.getElementById("btnSimpanInfo").textContent = "Terbitkan Pengumuman";
  document.getElementById("btnBatalEditInfo").style.display = "none";
}

async function simpanPengumuman() {
  const id = document.getElementById("editPengumumanId").value;
  const judul = document.getElementById("inpJudulInfo").value.trim();
  const kategori = document.getElementById("inpKategoriInfo").value;
  const isi = document.getElementById("inpIsiInfo").value.trim();
  if (!judul || !isi) return alert("Judul dan isi pengumuman wajib diisi!");

  const tanggal = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const res = await fetch("/api/admin/pengumuman", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-User": user.username },
    body: JSON.stringify({ action: id ? "update" : "create", id, judul, kategori, isi, tanggal })
  });
  const data = await res.json();
  alert(data.message);
  if (data.success) {
    resetFormPengumuman();
    muatPengumumanAdmin();
  }
}

async function hapusPengumuman(id) {
  if (!confirm("Hapus pengumuman ini?")) return;
  const res = await fetch("/api/admin/pengumuman", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-User": user.username },
    body: JSON.stringify({ action: "delete", id })
  });
  const data = await res.json();
  if (data.success) muatPengumumanAdmin();
}

muatPengumumanAdmin();
  // 1. MUAT DATA SISWA
  const KAMUS_MAPEL_ERAPOR = {
    "PAID BP": "Pendidikan Agama Islam & Budi Pekerti",
    "PP": "Pendidikan Pancasila",
    "BI_1": "Bahasa Indonesia",
    "BI_2": "Bahasa Inggris",
    "MU": "Matematika",
    "IPAI": "Ilmu Pengetahuan Alam (IPA)",
    "IPSI": "Ilmu Pengetahuan Sosial (IPS)",
    "PJODK": "PJOK",
    "I": "Informatika",
    "MLBD": "Muatan Lokal Bahasa Daerah (Madura)"
  };

  async function prosesImportExcel() {
    const fileInput = document.getElementById("fileLegerExcel");
    const statusEl = document.getElementById("statusImportExcel");
    const btn = document.getElementById("btnImportExcel");

    if (!fileInput.files || fileInput.files.length === 0) {
      return alert("Pilih file Excel leger e-Rapor (.xlsx) terlebih dahulu!");
    }

    btn.disabled = true;
    statusEl.style.color = "#1e3a8a";
    statusEl.textContent = "⏳ Membaca struktur file leger e-Rapor...";

    try {
      const file = fileInput.files[0];
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

      // 1. Deteksi Semester dari Baris 1 (misal: "LEGER NILAI RAPOR SISWA TAHUN PELAJARAN 2026/2027 GANJIL")
      const judulText = String(rows[0]?.[0] || "").trim();
      const matchSem = judulText.match(/(\d{4}\/\d{4}\s*(?:GANJIL|GENAP|GASAL))/i);
      const semester = matchSem ? matchSem[1].toUpperCase() : "2026/2027 GANJIL";

      // 2. Deteksi Kelas dari Baris 3 Kolom C (misal: ": 7A")
      const rawKelas = String(rows[2]?.[2] || rows[2]?.[1] || "").replace(/^:\s*/, "").trim();
      const kelas = rawKelas || "7A";

      // 3. Deteksi Header Mata Pelajaran (Baris 5-7, dari Kolom E/index 4 sampai sebelum Ketidakhadiran)
      const mapelCols = [];
      let biCounter = 0;
      for (let col = 4; col <= 15; col++) {
        const gabunganHeader = [rows[4]?.[col], rows[5]?.[col], rows[6]?.[col]]
          .map(v => String(v || "").trim())
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();

        if (!gabunganHeader || /ketidakhadiran|sakit|izin|alpa|ekstr/i.test(gabunganHeader)) break;

        let kode = gabunganHeader.toUpperCase();
        if (kode === "BI") {
          biCounter++;
          kode = `BI_${biCounter}`;
        }
        const namaMapel = KAMUS_MAPEL_ERAPOR[kode] || gabunganHeader;
        mapelCols.push({ col, namaMapel });
      }

      // 4. Ekstrak Baris Siswa mulai Baris 8 (index 7)
      const records = [];
      let jumlahSiswa = 0;
      for (let r = 7; r < rows.length; r++) {
        const row = rows[r];
        const namaSiswa = String(row?.[1] || "").trim();
        const nis = String(row?.[3] || "").trim();
        if (!namaSiswa || !nis || isNaN(Number(nis))) continue;

        jumlahSiswa++;
        for (const m of mapelCols) {
          const rawVal = row[m.col];
          if (rawVal !== "" && rawVal !== null && !isNaN(Number(rawVal))) {
            records.push({
              nis,
              nama_siswa: namaSiswa,
              mapel: m.namaMapel,
              nilai: Number(rawVal)
            });
          }
        }
      }

      if (records.length === 0) {
        throw new Error("Tidak ada angka nilai yang terbaca. Pastikan kolom nilai di file Excel sudah terisi.");
      }

      statusEl.textContent = `⏳ Mengirim ${records.length} nilai (${jumlahSiswa} siswa kelas ${kelas}) ke database...`;

      const res = await fetch("/api/admin/import-leger", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Admin-User": user.username },
        body: JSON.stringify({ semester, kelas, records })
      });
      const data = await res.json();

      if (!data.success) throw new Error(data.message);

      statusEl.style.color = "#15803d";
      statusEl.textContent = `✅ ${data.message}`;
      fileInput.value = "";
      if (typeof muatNilaiSiswa === "function") muatNilaiSiswa();
    } catch (err) {
      statusEl.style.color = "#dc2626";
      statusEl.textContent = `❌ Gagal: ${err.message}`;
    } finally {
      btn.disabled = false;
    }
  }
  async function muatNilaiSiswa() {
    if (user.role !== "siswa") return;
    document.getElementById("panelSiswa").style.display = "block";

    const res = await fetch(`/api/siswa/nilai?nis=${encodeURIComponent(user.username)}`);
    const data = await res.json();
    if (data.success) {
      daftarNilai = data.nilai;
      const semesters = [...new Set(daftarNilai.map(n => n.semester))];
      const sel = document.getElementById("filterSemester");
      semesters.forEach(s => {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = `Semester ${s}`;
        sel.appendChild(opt);
      });
      renderNilaiSiswa();
    }
  }

  function renderNilaiSiswa() {
    const sem = document.getElementById("filterSemester").value;
    const hasil = daftarNilai.filter(n => sem === "semua" || n.semester === sem);
    const tbody = document.getElementById("tbodyNilaiSiswa");

    if (hasil.length === 0) {
      document.getElementById("siswaRata").textContent = "-";
      document.getElementById("siswaJmlMapel").textContent = "0";
      document.getElementById("siswaTertinggi").textContent = "-";
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#64748b; padding:18px;">Belum ada data nilai e-Rapor untuk akun NIS <strong>${user.username}</strong>.</td></tr>`;
      return;
    }

    const total = hasil.reduce((acc, cur) => acc + Number(cur.nilai), 0);
    const rata = (total / hasil.length).toFixed(1);
    const maks = Math.max(...hasil.map(n => Number(n.nilai)));

    document.getElementById("siswaRata").textContent = rata;
    document.getElementById("siswaJmlMapel").textContent = hasil.length;
    document.getElementById("siswaTertinggi").textContent = maks;

    tbody.innerHTML = hasil.map(n => {
      const warna = n.nilai >= 85 ? "#16a34a" : n.nilai >= 75 ? "#0284c7" : "#f59e0b";
      return `
        <tr>
          <td><small>${n.semester}</small></td>
          <td><strong>${n.mapel}</strong></td>
          <td>
            <strong style="color:${warna}; font-size:15px;">${n.nilai}</strong> <small>/ 100</small>
            <div class="bar-wrap"><div class="bar-fill" style="width:${Math.min(n.nilai, 100)}%; background:${warna};"></div></div>
          </td>
          <td><span class="badge" style="background:#eff6ff; color:#1e3a8a;">${n.predikat || "-"}</span></td>
          <td style="color:#475569;">${n.deskripsi || "-"}</td>
        </tr>
      `;
    }).join("");
  }

  // 2. MUAT DATA ADMIN & STAF
  async function muatDataAdminStaf() {
    if (user.role !== "admin" && user.role !== "staf") return;
    document.getElementById("panelAdminStaf").style.display = "block";

    // Muat Leger (untuk Admin & Staf)
    const resLeger = await fetch("/api/admin/leger", { headers: { "X-Admin-User": user.username } });
    const dataLeger = await resLeger.json();
    if (dataLeger.success) {
      rawLeger = dataLeger.rows;
      const sems = [...new Set(rawLeger.map(r => r.semester).filter(Boolean))];
      const rombels = [...new Set(rawLeger.map(r => r.rombel).filter(Boolean))].sort();

      document.getElementById("legerSemester").innerHTML = `<option value="semua">Semua Semester</option>` + sems.map(s => `<option value="${s}">${s}</option>`).join("");
      document.getElementById("legerRombel").innerHTML = `<option value="semua">Semua Rombel (Urut NIS)</option>` + rombels.map(r => `<option value="${r}">Rombel ${r}</option>`).join("");
      renderLeger();
    }

    // Muat Kelola Akun (Hanya untuk Admin Utama)
    if (user.role === "admin") {
      document.getElementById("cardAkun").style.display = "block";
      const resUsers = await fetch("/api/admin/users", { headers: { "X-Admin-User": user.username } });
      const dataUsers = await resUsers.json();
      if (dataUsers.success) {
        daftarUsers = dataUsers.users;
        const siswa = daftarUsers.filter(u => u.role === "siswa").length;
        const guru = daftarUsers.filter(u => u.role === "guru").length;
        const staf = daftarUsers.filter(u => u.role === "staf").length;
        document.getElementById("statAkun").textContent = `Total: ${daftarUsers.length} Akun (${siswa} Siswa • ${guru} Guru • ${staf} Staf)`;
        renderTabel();
      }
    }
  }

 function tentukanTier(rata) {
  if (rata === null || isNaN(rata)) {
    return { kode: "-", label: "Belum Ada Nilai", warna: "#64748b" };
  }
  if (rata >= 85) {
    return { kode: "Tier 1", label: "Pintar (≥ 85,0)", warna: "#15803d" };
  }
  if (rata >= 75) {
    return { kode: "Tier 2", label: "Sedang (75,0–84,9)", warna: "#b45309" };
  }
  return { kode: "Tier 3", label: "Bimbingan Khusus (< 75,0)", warna: "#b91c1c" };
}

function renderLeger() {
  const sem = document.getElementById("legerSemester")?.value || "semua";
  const rombel = document.getElementById("legerRombel")?.value || "semua";
  const cari = (document.getElementById("legerCari")?.value || "").trim().toLowerCase();
  const urutan = document.getElementById("legerUrutan")?.value || "nis";
  const tierFilter = document.getElementById("legerTier")?.value || "semua";

  const sumber = Array.isArray(dataLegerGlobal) ? dataLegerGlobal : [];
  const tersaring = sumber.filter(item => {
    const cocokSem = sem === "semua" || item.semester === sem;
    const cocokRombel = rombel === "semua" || item.rombel === rombel;
    const cocokCari = !cari ||
      String(item.nis || "").toLowerCase().includes(cari) ||
      String(item.nama || item.nama_siswa || "").toLowerCase().includes(cari);
    return cocokSem && cocokRombel && cocokCari;
  });

  // Kelompokkan per siswa agar bisa dihitung rata-rata & tier-nya
  const mapSiswa = {};
  tersaring.forEach(row => {
    const nisKey = String(row.nis || "");
    if (!mapSiswa[nisKey]) {
      mapSiswa[nisKey] = {
        nis: nisKey,
        nama: row.nama || row.nama_siswa || "-",
        rombel: row.rombel || row.kelas || "-",
        nilaiList: []
      };
    }
    const angka = Number(row.nilai);
    if (!isNaN(angka)) mapSiswa[nisKey].nilaiList.push(angka);
  });

  let daftar = Object.values(mapSiswa).map(s => {
    const jumlah = s.nilaiList.reduce((a, b) => a + b, 0);
    const rata = s.nilaiList.length > 0 ? Number((jumlah / s.nilaiList.length).toFixed(2)) : null;
    const tier = tentukanTier(rata);
    return { ...s, jumlah, rata, tier };
  });

  // Filter berdasarkan 3 Tier
  if (tierFilter !== "semua") {
    daftar = daftar.filter(s => {
      if (tierFilter === "tier1") return s.rata !== null && s.rata >= 85;
      if (tierFilter === "tier2") return s.rata !== null && s.rata >= 75 && s.rata < 85;
      if (tierFilter === "tier3") return s.rata !== null && s.rata < 75;
      return true;
    });
  }

  // Urutkan sesuai pilihan dropdown
  if (urutan === "nis") {
    daftar.sort((a, b) => String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));
  } else if (urutan === "rata_desc") {
    daftar.sort((a, b) => (b.rata ?? -1) - (a.rata ?? -1) || String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));
  } else if (urutan === "rata_asc") {
    daftar.sort((a, b) => (a.rata ?? 999) - (b.rata ?? 999) || String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));
  }

  const subKop = document.getElementById("subKopPrint");
  if (subKop) {
    const labelUrut = urutan === "nis" ? "Urut NIS (Buku Induk)" : (urutan === "rata_desc" ? "Urut Rata-Rata Tertinggi" : "Urut Rata-Rata Terendah");
    subKop.textContent = `Semester: ${sem} • Rombel: ${rombel} • ${labelUrut} • Filter: ${tierFilter.toUpperCase()}`;
  }

  const tbody = document.getElementById("tbodyLeger");
  if (!tbody) return;

  if (daftar.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#64748b; padding:12px;">Tidak ada data siswa yang sesuai filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = daftar.map((s, idx) => `
    <tr>
      <td style="text-align:center;">${idx + 1}</td>
      <td style="text-align:center; font-weight:600;">${s.nis}</td>
      <td>${s.nama}</td>
      <td style="text-align:center;">${s.rombel}</td>
      <td style="text-align:center; font-weight:700;">${s.rata !== null ? s.rata.toFixed(1) : "-"}</td>
      <td style="text-align:center; font-weight:700; color:${s.tier.warna};">${s.tier.kode}</td>
      <td>${s.tier.label}</td>
    </tr>
  `).join("");
}

function cetakLeger() {
  renderLeger();
  const kop = document.getElementById("kopPrintLeger");
  if (kop) kop.style.display = "block";
  window.print();
  if (kop) kop.style.display = "none";
}

  function renderTabel() {
    const q = document.getElementById("cari").value.toLowerCase();
    const rf = document.getElementById("filterRole").value;
    const hasil = daftarUsers.filter(u =>
      (rf === "semua" || u.role === rf) &&
      (u.username.toLowerCase().includes(q) || u.nama_lengkap.toLowerCase().includes(q) || (u.kelas_jabatan || "").toLowerCase().includes(q))
    );

    document.getElementById("tbody").innerHTML = hasil.map((u, i) => `
      <tr>
        <td>${i + 1}</td>
        <td style="font-family:monospace;">${u.username}</td>
        <td><strong>${u.nama_lengkap}</strong></td>
        <td><span class="badge" style="background:${u.role==='guru'?'#dbeafe':u.role==='admin'?'#fef3c7':u.role==='staf'?'#e0e7ff':'#dcfce7'}">${u.role.toUpperCase()}</span></td>
        <td>${u.kelas_jabatan || "-"}</td>
        ${modeEditAkunAktif ? `
          <td style="white-space:nowrap;">
            <button onclick="aksiUser('reset', ${u.id}, '${u.nama_lengkap}')" class="btn btn-warn">Reset PW</button>
            ${u.role !== 'admin' ? `<button onclick="aksiUser('delete', ${u.id}, '${u.nama_lengkap}')" class="btn btn-red">Hapus</button>` : ''}
          </td>
        ` : ''}
      </tr>
    `).join("");
  }

  async function tambahAkun() {
    const username = document.getElementById("addUser").value;
    const nama_lengkap = document.getElementById("addNama").value;
    const role = document.getElementById("addRole").value;
    const kelas_jabatan = document.getElementById("addKelas").value;
    if (!username || !nama_lengkap) return alert("NIS/NIP dan Nama wajib diisi!");

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-User": user.username },
      body: JSON.stringify({ username, nama_lengkap, role, kelas_jabatan })
    });
    const data = await res.json();
    alert(data.message);
    if (data.success) {
      document.getElementById("addUser").value = "";
      document.getElementById("addNama").value = "";
      document.getElementById("addKelas").value = "";
      muatDataAdminStaf();
    }
  }

  async function aksiUser(action, id, nama) {
    if (!confirm(action === "reset" ? `Reset password ${nama} ke spenstra2027?` : `PERINGATAN: Hapus permanen akun ${nama}?`)) return;
    const res = await fetch("/api/admin/user-action", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-User": user.username },
      body: JSON.stringify({ action, id })
    });
    const data = await res.json();
    alert(data.message);
    if (data.success) muatDataAdminStaf();
  }

  async function gantiPassword() {
    const oldPassword = document.getElementById("oldPass").value;
    const newPassword = document.getElementById("newPass").value;
    const msg = document.getElementById("msgPass");
    const res = await fetch("/api/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: user.username, oldPassword, newPassword })
    });
    const data = await res.json();
    msg.style.color = data.success ? "#16a34a" : "#dc2626";
    msg.textContent = data.message;
  }

  function logout() {
    localStorage.removeItem("spenstra_user");
    window.location.href = "/";
  }
function tentukanTier(rata) {
    if (rata === null || isNaN(rata)) {
      return { kode: "-", label: "Belum Ada Nilai", warna: "#64748b" };
    }
    if (rata >= 85) {
      return { kode: "Tier 1", label: "Pintar (≥ 85,0)", warna: "#15803d" };
    }
    if (rata >= 75) {
      return { kode: "Tier 2", label: "Sedang (75,0–84,9)", warna: "#b45309" };
    }
    return { kode: "Tier 3", label: "Bimbingan Khusus (< 75,0)", warna: "#b91c1c" };
  }

  function pastikanPanelLeger() {
    const tbody = document.getElementById("tbodyLeger");
    if (!tbody || document.getElementById("areaCetakLeger")) return;
    const tabel = tbody.closest("table");
    if (!tabel || !tabel.parentElement) return;

    const wadah = tabel.parentElement;
    const pembungkus = document.createElement("div");
    pembungkus.id = "areaCetakLeger";
    pembungkus.innerHTML = `
      <div id="panelGrafikTier" style="margin-bottom:12px; padding:12px; border:1px solid #e2e8f0; border-radius:8px; background:#f8fafc;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <strong style="font-size:13.5px; color:#1e3a8a;">📊 Grafik Sebaran Pencapaian 3 Tier Akademik</strong>
          <span id="ringkasanAngkaTier" style="font-size:12.5px; font-weight:600; color:#334155;">Memuat rekap tier...</span>
        </div>
        <canvas id="canvasGrafikTier" width="900" height="200" style="width:100%; max-height:220px; display:block; background:#fff; border-radius:6px;"></canvas>
        <div id="catatanAnalisisTier" style="margin-top:10px; padding:10px 12px; background:#ffffff; border:1px dashed #cbd5e1; border-radius:6px; font-size:12.5px; color:#334155;">
          Menunggu data nilai untuk analisis sebaran 3 Tier...
        </div>
      </div>
    `;
    wadah.parentNode.insertBefore(pembungkus, wadah);
    pembungkus.appendChild(wadah);
  }

  function renderGrafikTier(daftar) {
    pastikanPanelLeger();
    const canvas = document.getElementById("canvasGrafikTier");
    const ringkasan = document.getElementById("ringkasanAngkaTier");
    const catatan = document.getElementById("catatanAnalisisTier");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bernilai = (daftar || []).filter(s => s.rata !== null && !isNaN(s.rata));
    const t1 = bernilai.filter(s => s.rata >= 85).length;
    const t2 = bernilai.filter(s => s.rata >= 75 && s.rata < 85).length;
    const t3 = bernilai.filter(s => s.rata < 75).length;
    const total = bernilai.length;
    const pct = (n) => (total > 0 ? ((n / total) * 100).toFixed(1) : "0.0");

    if (ringkasan) {
      ringkasan.textContent =
        `Dinilai: ${total} siswa | ` +
        `Tier 1 (≥85): ${t1} (${pct(t1)}%) | ` +
        `Tier 2 (75–84,9): ${t2} (${pct(t2)}%) | ` +
        `Tier 3 (<75): ${t3} (${pct(t3)}%)`;
    }

    if (catatan) {
      if (total === 0) {
        catatan.textContent = "Belum ada nilai yang masuk untuk dianalisis. Unggah nilai e-Rapor terlebih dahulu untuk melihat sebaran Tier 1, Tier 2, dan Tier 3.";
      } else {
        const p3 = Number(pct(t3));
        const p1 = Number(pct(t1));
        const saran = p3 >= 25
          ? "Proporsi Tier 3 cukup tinggi (≥25%): disarankan evaluasi metode pembelajaran, penguatan konsep dasar, dan pendampingan khusus."
          : p1 >= 40
            ? "Proporsi Tier 1 kuat (≥40%): pertahankan strategi pembelajaran aktif serta siapkan pengayaan / seleksi lomba atau OSN."
            : "Sebaran kelas relatif berimbang: kombinasikan pembelajaran berdiferensiasi, pengayaan Tier 1, dan bimbingan bertahap Tier 3.";
        catatan.innerHTML = `<strong>Catatan Analisis Guru / Evaluasi Metode:</strong> ${saran}`;
      }
    }

    const items = [
      { label: "Tier 1: Pintar (≥85,0)", count: t1, color: "#16a34a" },
      { label: "Tier 2: Sedang (75–84,9)", count: t2, color: "#d97706" },
      { label: "Tier 3: Bimbingan (<75,0)", count: t3, color: "#dc2626" }
    ];

    const maxVal = Math.max(1, ...items.map(i => i.count));
    const padLeft = 45, padRight = 24, padTop = 26, padBottom = 38;
    const chartW = w - padLeft - padRight;
    const chartH = h - padTop - padBottom;

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop);
    ctx.lineTo(padLeft, padTop + chartH);
    ctx.lineTo(padLeft + chartW, padTop + chartH);
    ctx.stroke();

    const slotW = chartW / items.length;
    const barW = Math.min(130, slotW * 0.45);

    items.forEach((item, idx) => {
      const barH = (item.count / maxVal) * (chartH - 18);
      const x = padLeft + idx * slotW + (slotW - barW) / 2;
      const y = padTop + chartH - barH;

      ctx.fillStyle = item.color;
      ctx.fillRect(x, y, barW, barH);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${item.count} (${pct(item.count)}%)`, x + barW / 2, Math.max(14, y - 6));

      ctx.fillStyle = "#334155";
      ctx.font = "12px sans-serif";
      ctx.fillText(item.label, x + barW / 2, padTop + chartH + 20);
    });
  }

  function renderLeger() {
    pastikanPanelLeger();
    const sem = document.getElementById("legerSemester")?.value || "semua";
    const rombel = document.getElementById("legerRombel")?.value || "semua";
    const cari = (document.getElementById("legerCari")?.value || "").trim().toLowerCase();
    const urutan = document.getElementById("legerUrutan")?.value || "nis";
    const tierFilter = document.getElementById("legerTier")?.value || "semua";

    const sumber = Array.isArray(window.rawLeger) ? window.rawLeger : (typeof rawLeger !== "undefined" && Array.isArray(rawLeger) ? rawLeger : []);
    const tersaring = sumber.filter(item => {
      const namaItem = item.nama_lengkap || item.nama_siswa || item.nama || "";
      const rombelItem = item.rombel || item.kelas || "";
      const cocokSem = sem === "semua" || !item.semester || item.semester === sem;
      const cocokRombel = rombel === "semua" || rombelItem === rombel;
      const cocokCari = !cari ||
        String(item.nis || "").toLowerCase().includes(cari) ||
        String(namaItem).toLowerCase().includes(cari);
      return cocokSem && cocokRombel && cocokCari;
    });

    const mapSiswa = {};
    tersaring.forEach(row => {
      const nisKey = String(row.nis || "").trim();
      if (!nisKey) return;
      if (!mapSiswa[nisKey]) {
        mapSiswa[nisKey] = {
          nis: nisKey,
          nama: row.nama_lengkap || row.nama_siswa || row.nama || "-",
          rombel: row.rombel || row.kelas || "-",
          nilaiList: []
        };
      }
      if (row.nilai !== null && row.nilai !== undefined && row.nilai !== "" && !isNaN(Number(row.nilai))) {
        mapSiswa[nisKey].nilaiList.push(Number(row.nilai));
      }
    });

    let daftar = Object.values(mapSiswa).map(s => {
      const jumlah = s.nilaiList.reduce((a, b) => a + b, 0);
      const rata = s.nilaiList.length > 0 ? Number((jumlah / s.nilaiList.length).toFixed(2)) : null;
      const tier = tentukanTier(rata);
      return { ...s, jumlah, rata, tier };
    });

    if (tierFilter !== "semua") {
      daftar = daftar.filter(s => {
        if (tierFilter === "tier1") return s.rata !== null && s.rata >= 85;
        if (tierFilter === "tier2") return s.rata !== null && s.rata >= 75 && s.rata < 85;
        if (tierFilter === "tier3") return s.rata !== null && s.rata < 75;
        return true;
      });
    }

    if (urutan === "nis") {
      daftar.sort((a, b) => String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));
    } else if (urutan === "rata_desc") {
      daftar.sort((a, b) => (b.rata ?? -1) - (a.rata ?? -1) || String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));
    } else if (urutan === "rata_asc") {
      daftar.sort((a, b) => (a.rata ?? 999) - (b.rata ?? 999) || String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));
    }

    renderGrafikTier(daftar);

    const subKop = document.getElementById("subKopPrint");
    if (subKop) {
      const labelUrut = urutan === "nis" ? "Urut NIS (Buku Induk)" : (urutan === "rata_desc" ? "Urut Rata-Rata Tertinggi" : "Urut Rata-Rata Terendah");
      subKop.textContent = `Semester: ${sem} • Rombel: ${rombel} • ${labelUrut} • Filter: ${tierFilter.toUpperCase()}`;
    }

    const tbody = document.getElementById("tbodyLeger");
    if (!tbody) return;

    if (daftar.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#64748b; padding:12px;">Tidak ada data siswa yang sesuai filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = daftar.map((s, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="text-align:center; font-weight:600;">${s.nis}</td>
        <td>${s.nama}</td>
        <td style="text-align:center;">${s.rombel}</td>
        <td style="text-align:center; font-weight:700;">${s.rata !== null ? s.rata.toFixed(1) : "-"}</td>
        <td style="text-align:center; font-weight:700; color:${s.tier.warna};">${s.tier.kode}</td>
        <td>${s.tier.label}</td>
      </tr>
    `).join("");
  }

  function cetakLeger() {
    renderLeger();
    const kop = document.getElementById("kopPrintLeger");
    if (kop) kop.style.display = "block";
    window.print();
    if (kop) kop.style.display = "none";
  }
  const PETA_MENU = {
    "leger": "cardLeger",
    "import-leger": "cardImportLeger",
    "import-csv": "cardImport",
    "pengumuman": "cardPengumuman",
    "akun": "cardAkun",
    "nilai-siswa": "panelSiswa",
    "password": "cardPassword"
  };

  function aturHakAksesMenu() {
    const roleAktif = (user?.role || "").toLowerCase();
    document.querySelectorAll("#sidebarMenu .nav-item").forEach(btn => {
      const allowed = (btn.dataset.roles || "").split(",").map(s => s.trim().toLowerCase());
      btn.style.display = allowed.includes(roleAktif) ? "flex" : "none";
    });
  }

  function pilihMenu(kodeMenu) {
    aturHakAksesMenu();
    Object.values(PETA_MENU).forEach(idEl => {
      const el = document.getElementById(idEl);
      if (el) el.style.display = "none";
    });

    if (kodeMenu !== "nilai-siswa") {
      const panelSiswa = document.getElementById("panelSiswa");
      if (panelSiswa) panelSiswa.style.display = "none";
    }

    const targetId = PETA_MENU[kodeMenu];
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.style.display = "block";

    document.querySelectorAll("#sidebarMenu .nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.menu === kodeMenu);
    });

    const sidebar = document.getElementById("sidebarMenu");
    if (sidebar && window.innerWidth <= 820) {
      sidebar.classList.remove("open");
    }
  }

  function toggleSidebar() {
    const sidebar = document.getElementById("sidebarMenu");
    if (sidebar) sidebar.classList.toggle("open");
  }
  muatNilaiSiswa();
  muatDataAdminStaf();
  aturHakAksesMenu();
  pilihMenu(user?.role === "siswa" ? "nilai-siswa" : "leger");
}
