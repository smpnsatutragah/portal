const user = JSON.parse(localStorage.getItem("spenstra_user") || "null");
if (!user || !user.username) {
  alert("Silakan login terlebih dahulu di halaman utama!");
  window.location.href = "/";
}

function perbaruiInfoUser() {
  const el = document.getElementById("infoUser");
  if (!el || !user) return;
  const nama = user.nama_lengkap || user.username || "-";
  const roleLabel = String(user.role || "USER").toUpperCase();
  const kelasLabel = user.kelas_jabatan || "-";
  el.textContent = `${nama} (${roleLabel} • ${kelasLabel})`;
}

perbaruiInfoUser();

let daftarUsers = [];
let daftarNilai = [];
let rawLeger = [];
let daftarPengumuman = [];
let modeEditAkunAktif = false;

function toggleModeEditAkun() {
  modeEditAkunAktif = !modeEditAkunAktif;
  const btn = document.getElementById("btnToggleAksi");
  const th = document.getElementById("thAksi");
  if (modeEditAkunAktif) {
    btn.textContent = "🔓 Mode Reset/Hapus Aktif (Klik untuk Kunci Kembali)";
    btn.style.background = "#fef3c7";
    btn.style.borderColor = "#f59e0b";
    if (th) th.style.display = "table-cell";
  } else {
    btn.textContent = "🔒 Tombol Reset/Hapus Terkunci (Klik untuk Buka)";
    btn.style.background = "#e2e8f0";
    btn.style.borderColor = "#cbd5e1";
    if (th) th.style.display = "none";
  }
  renderTabel();
}

async function muatPengumumanAdmin() {
  const roleLower = String(user?.role || "").toLowerCase();
  if (roleLower !== "admin" && roleLower !== "staf") return;
  const res = await fetch("/api/pengumuman");
  const data = await res.json();
  if (data.success) {
    daftarPengumuman = data.items;
    const tbody = document.getElementById("tbodyPengumuman");
    if (!tbody) return;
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

const MAPEL_BAKU = ["PAI", "PKN", "BIN", "BIG", "MAT", "IPA", "IPS", "SBP", "PJK", "TIK", "MDR"];
const KOLOM_NON_MAPEL = new Set([
  "NO", "NAMA", "NAMA SISWA", "NAMA_SISWA", "NISN", "NIS",
  "KELAS", "ROMBEL", "ROMBLE", "SEMESTER", "TP", "TAHUN PELAJARAN",
  "SAKIT", "IZIN", "ALPA", "S", "I", "A", "KETIDAKHADIRAN",
  "EKSTRAKURIKULER", "EKSTRA KURIKULER", "EKSKUL",
  "KETERANGAN MAPEL", "KETERANGAN MAPEL :", "RATA-RATA", "RATA RATA", "JUMLAH", "RANK", "PERINGKAT", ""
]);

function deteksiBarisHeaderLeger(rows) {
  for (let r = 0; r < rows.length; r++) {
    const row = (rows[r] || []).map(v => String(v || "").trim().toUpperCase());
    const punyaNisAtauNama = row.includes("NIS") || row.includes("NAMA") || row.includes("NAMA SISWA");
    const punyaMapel = row.some(v => MAPEL_BAKU.includes(v));
    if (punyaNisAtauNama && punyaMapel) {
      return r;
    }
  }
  return -1;
}

function ekstrakTahunDanSemester(rows) {
  const headerIdx = deteksiBarisHeaderLeger(rows);
  if (headerIdx >= 0) {
    const headers = (rows[headerIdx] || []).map(v => String(v || "").trim().toUpperCase());
    const idxSem = headers.findIndex(h => ["SEMESTER", "TP", "TAHUN PELAJARAN"].includes(h));
    if (idxSem >= 0) {
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const val = String(rows[r]?.[idxSem] || "").trim();
        if (val) {
          const m = val.match(/(\d{4}\s*\/\s*\d{4})\s*(?:[-–—]|\s+)?(GANJIL|GENAP|GASAL|SEMESTER\s*[12I]+)?/i);
          if (m) {
            const tahun = m[1].replace(/\s+/g, "");
            const sem = m[2] ? m[2].toUpperCase().replace(/\s+/g, " ") : "";
            return sem ? `${tahun} ${sem}` : tahun;
          }
          return val;
        }
      }
    }
  }

  const kandidat = [
    rows?.[0]?.[0],
    rows?.[0]?.[1],
    rows?.[1]?.[0],
    rows?.[2]?.[0]
  ]
    .map(v => String(v || "").trim())
    .filter(Boolean);

  const gabungan = kandidat.join(" | ");
  const matchPeriode = gabungan.match(
    /(\d{4}\s*\/\s*\d{4})\s*(?:[-–—]|\s+)?(GANJIL|GENAP|GASAL|SEMESTER\s*[12I]+)?/i
  );

  if (matchPeriode) {
    const tahun = matchPeriode[1].replace(/\s+/g, "");
    const sem = matchPeriode[2]
      ? matchPeriode[2].toUpperCase().replace(/\s+/g, " ")
      : "";
    return sem ? `${tahun} ${sem}` : tahun;
  }

  return kandidat[0] || "2024/2025 GENAP";
}

function terlihatSepertiRombelValid(teks) {
  const bersih = String(teks || "").replace(/^kelas\s*:?\s*/i, "").trim();
  if (!bersih || bersih.length > 15) return false;
  if (/keterangan|mapel|semester|tahun|nama|siswa|nis/i.test(bersih)) return false;
  return /^(?:[789]|VII|VIII|IX)\s*[A-Z0-9_-]{0,6}$/i.test(bersih) || /^[A-Z0-9]{1,8}$/i.test(bersih);
}

function ekstrakRombelC3(rows) {
  const headerIdx = deteksiBarisHeaderLeger(rows);
  if (headerIdx >= 0) {
    const headers = (rows[headerIdx] || []).map(v => String(v || "").trim().toUpperCase());
    const idxKelas = headers.findIndex(h => ["KELAS", "ROMBEL", "ROMBLE"].includes(h));
    if (idxKelas >= 0) {
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const val = String(rows[r]?.[idxKelas] || "").replace(/^kelas\s*:?\s*/i, "").trim();
        if (val && terlihatSepertiRombelValid(val)) return val;
      }
    }
  }

  const c3 = String(rows?.[2]?.[2] || "").replace(/^:\s*/, "").trim();
  if (c3 && !/^kelas$/i.test(c3)) {
    return c3.replace(/^kelas\s*:?\s*/i, "").trim();
  }

  const sekitarC3 = [rows?.[2]?.[3], rows?.[3]?.[2]]
    .map(v => String(v || "").replace(/^:\s*/, "").trim())
    .find(v => v && !/^kelas$/i.test(v));
  if (sekitarC3) return sekitarC3;

  for (let r = 0; r < Math.min(rows.length, 6); r++) {
    for (let c = 0; c < Math.min((rows[r] || []).length, 6); c++) {
      const sel = String(rows[r][c] || "").trim();
      const matchInline = sel.match(/^(?:kelas|rombel|romble)\s*:?\s*(.+)$/i);
      if (matchInline && matchInline[1].trim()) {
        return matchInline[1].trim();
      }
      if (/^(?:kelas|rombel|romble)\s*:?$/i.test(sel)) {
        const kanan = String(rows[r][c + 1] || "").replace(/^:\s*/, "").trim();
        if (kanan) return kanan;
      }
    }
  }

  return "7A";
}

function bacaKolomMapelAsli(rows) {
  const headerIdx = deteksiBarisHeaderLeger(rows);
  const mapelCols = [];

  if (headerIdx >= 0) {
    const headers = (rows[headerIdx] || []).map(v => String(v || "").trim());
    headers.forEach((h, col) => {
      const upper = h.toUpperCase().replace(/\s+/g, " ").trim();
      if (!upper) return;
      if (/ketidakhadiran|sakit|izin|alpa|ekstrakurikuler|ekstra\s*kurikuler|keterangan\s*mapel/i.test(upper)) {
        return;
      }
      if (KOLOM_NON_MAPEL.has(upper)) return;
      mapelCols.push({ col, namaMapel: upper });
    });
    return mapelCols;
  }

  for (let col = 4; col <= 24; col++) {
    const gabunganHeader = [rows[4]?.[col], rows[5]?.[col], rows[6]?.[col]]
      .map(v => String(v || "").trim())
      .filter(Boolean)
      .join(" ")
      .replace(/^MATA\s*PELAJARAN\s*\/\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();

    if (/ketidakhadiran|sakit|izin|alpa|ekstrakurikuler|ekstr/i.test(gabunganHeader)) {
      break;
    }

    if (!gabunganHeader) continue;

    mapelCols.push({
      col,
      namaMapel: gabunganHeader.toUpperCase()
    });
  }
  return mapelCols;
}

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

    const headerIdx = deteksiBarisHeaderLeger(rows);
    const headers = headerIdx >= 0 ? (rows[headerIdx] || []).map(v => String(v || "").trim().toUpperCase()) : [];

    const idxNis = headerIdx >= 0 ? headers.findIndex(h => h === "NIS") : 3;
    const idxNama = headerIdx >= 0 ? headers.findIndex(h => ["NAMA", "NAMA SISWA", "NAMA_SISWA"].includes(h)) : 1;
    const idxKelas = headerIdx >= 0 ? headers.findIndex(h => ["KELAS", "ROMBEL", "ROMBLE"].includes(h)) : -1;
    const idxSemester = headerIdx >= 0 ? headers.findIndex(h => ["SEMESTER", "TP", "TAHUN PELAJARAN"].includes(h)) : -1;

    const semesterDefault = ekstrakTahunDanSemester(rows);
    const kelasDefault = ekstrakRombelC3(rows);
    const mapelCols = bacaKolomMapelAsli(rows);

    const records = [];
    let jumlahSiswa = 0;
    const startRow = headerIdx >= 0 ? headerIdx + 1 : 7;

    for (let r = startRow; r < rows.length; r++) {
      const row = rows[r];
      const teksBaris = (row || []).map(v => String(v || "").trim()).join(" ");
      if (/keterangan\s*mapel/i.test(teksBaris)) break;

      const namaSiswa = String(row?.[idxNama >= 0 ? idxNama : 1] || "").trim();
      const nis = String(row?.[idxNis >= 0 ? idxNis : 3] || "").trim();
      if (!namaSiswa || !nis || isNaN(Number(nis))) continue;

      const kelasBaris = idxKelas >= 0 ? String(row?.[idxKelas] || "").trim() : "";
      const semesterBaris = idxSemester >= 0 ? String(row?.[idxSemester] || "").trim() : "";
      const kelas = kelasBaris || kelasDefault;
      const semester = semesterBaris || semesterDefault;

      jumlahSiswa++;
      for (const m of mapelCols) {
        const rawVal = row?.[m.col];
        if (rawVal === "" || rawVal === null || rawVal === undefined) continue;

        const angka = Number(String(rawVal).replace(",", ".").trim());
        if (!Number.isNaN(angka)) {
          records.push({
            nis,
            nama_siswa: namaSiswa,
            kelas,
            semester,
            mapel: m.namaMapel,
            nilai: angka
          });
        }
      }
    }

    if (records.length === 0) {
      throw new Error("Tidak ada angka nilai yang terbaca. Pastikan kolom nilai di file Excel sudah terisi.");
    }

    const kelasKirim = records.find(r => r.kelas && terlihatSepertiRombelValid(r.kelas))?.kelas || kelasDefault;
    const semesterKirim = records.find(r => r.semester)?.semester || semesterDefault;

    statusEl.textContent = `⏳ Mengirim ${records.length} nilai (${jumlahSiswa} siswa kelas ${kelasKirim} • ${semesterKirim}) ke database...`;

    const res = await fetch("/api/admin/import-leger", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-User": user.username
      },
      body: JSON.stringify({ semester: semesterKirim, kelas: kelasKirim, records })
    });
    const data = await res.json();

    if (!data.success) throw new Error(data.message);

    statusEl.style.color = "#15803d";
    statusEl.textContent = `✅ ${data.message} (${semesterKirim} • Kelas ${kelasKirim})`;
    fileInput.value = "";
    if (typeof muatDataAdminStaf === "function") muatDataAdminStaf();
    if (typeof muatNilaiSiswa === "function") muatNilaiSiswa();
  } catch (err) {
    statusEl.style.color = "#dc2626";
    statusEl.textContent = `❌ Gagal: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
}

async function muatNilaiSiswa() {
  if (String(user?.role || "").toLowerCase() !== "siswa") return;
  document.getElementById("panelSiswa").style.display = "block";

  const res = await fetch(`/api/siswa/nilai?nis=${encodeURIComponent(user.username)}`);
  const data = await res.json();
  if (data.success) {
    daftarNilai = data.nilai;
    const semesters = [...new Set(daftarNilai.map(n => n.semester))];
    const sel = document.getElementById("filterSemester");
    sel.innerHTML = `<option value="semua">Semua Semester</option>`;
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

function isiDropdownFilterLeger(rows) {
  const sems = [...new Set(rows.map(r => r.semester).filter(Boolean))];
  const rombels = [...new Set(rows.map(r => r.rombel || r.kelas).filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b), undefined, { numeric: true })
  );

  const optSem = `<option value="semua">Semua Tahun / Semester</option>` +
    sems.map(s => `<option value="${s}">${s}</option>`).join("");
  const optRombel = `<option value="semua">Semua Rombel (Urut NIS)</option>` +
    rombels.map(r => `<option value="${r}">Rombel ${r}</option>`).join("");

  ["tierSemester", "dknSemester"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = optSem;
  });

  ["tierRombel", "dknRombel"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = optRombel;
  });
}

function normalisasiBarisLeger(r) {
  if (!r || typeof r !== "object") return null;
  const nis = String(r.nis ?? r.nis_siswa ?? r.student_nis ?? r.username ?? "").trim();
  const nama = String(r.nama_siswa ?? r.nama_lengkap ?? r.nama ?? r.student_name ?? "").trim();
  const kelas = String(r.kelas ?? r.rombel ?? r.kelas_siswa ?? r.romble ?? "").trim();
  const semester = String(r.semester ?? r.periode ?? r.tp ?? "").trim();
  const mapel = String(r.mapel ?? r.mata_pelajaran ?? r.kode_mapel ?? r.subject ?? "").trim().toUpperCase();
  const nilaiRaw = r.nilai ?? r.skor ?? r.score ?? r.value;
  return {
    ...r,
    nis,
    nama_siswa: nama || (nis ? `Siswa ${nis}` : "-"),
    nama_lengkap: nama || (nis ? `Siswa ${nis}` : "-"),
    kelas,
    rombel: kelas,
    semester,
    mapel,
    nilai: nilaiRaw
  };
}

async function muatDataAdminStaf() {
  const roleLower = String(user?.role || "").toLowerCase();
  if (roleLower !== "admin" && roleLower !== "staf") return;
  document.getElementById("panelAdminStaf").style.display = "block";

  try {
    const resLeger = await fetch("/api/admin/leger", {
      headers: {
        "Content-Type": "application/json",
        "X-Admin-User": user.username,
        "X-User-Role": user.role || ""
      }
    });
    const dataLeger = await resLeger.json();
    console.log("Respons /api/admin/leger:", dataLeger);

    const kandidatArray = [
      dataLeger?.rows,
      dataLeger?.allRows,
      dataLeger?.data,
      dataLeger?.items,
      dataLeger?.records,
      dataLeger?.results,
      dataLeger?.nilai
    ].find(arr => Array.isArray(arr) && arr.length > 0)
      || (Array.isArray(dataLeger?.rows) ? dataLeger.rows : []);

    rawLeger = kandidatArray.map(normalisasiBarisLeger).filter(Boolean);
    window.rawLeger = rawLeger;
    isiDropdownFilterLeger(rawLeger);
    renderTierBsan();
    renderLegerDkn();
  } catch (err) {
    console.error("Gagal memuat /api/admin/leger:", err);
  }

  if (String(user?.role || "").toLowerCase() === "admin") {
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

function susunDataSiswaLeger(sumber, { sem = "semua", rombel = "semua", cari = "" }) {
  const setMapel = new Set();
  const mapSiswa = {};

  const tersaring = (sumber || []).filter(item => {
    const namaItem = item.nama_lengkap || item.nama_siswa || item.nama || "";
    const rombelItem = item.rombel || item.kelas || "";
    const cocokSem = sem === "semua" || !item.semester || item.semester === sem;
    const cocokRombel = rombel === "semua" || rombelItem === rombel;
    const cocokCari = !cari ||
      String(item.nis || "").toLowerCase().includes(cari) ||
      String(namaItem).toLowerCase().includes(cari);
    return cocokSem && cocokRombel && cocokCari;
  });

  tersaring.forEach(row => {
    const nisKey = String(row.nis || "").trim();
    if (!nisKey) return;
    const rombelKey = String(row.rombel || row.kelas || "-").trim();
    const semKey = String(row.semester || "").trim();
    const groupKey = rombel === "semua" ? `${nisKey}__${semKey}__${rombelKey}` : nisKey;

    if (!mapSiswa[groupKey]) {
      mapSiswa[groupKey] = {
        nis: nisKey,
        nama: row.nama_lengkap || row.nama_siswa || row.nama || "-",
        rombel: rombelKey,
        semester: semKey,
        mapelNilai: {},
        nilaiList: []
      };
    }

    const namaMapel = String(row.mapel || "").trim().toUpperCase();
    const rawNilai = row.nilai !== null && row.nilai !== undefined ? String(row.nilai).replace(",", ".").trim() : "";
    if (rawNilai !== "" && !isNaN(Number(rawNilai))) {
      const angka = Number(rawNilai);
      mapSiswa[groupKey].nilaiList.push(angka);
      if (namaMapel) {
        setMapel.add(namaMapel);
        mapSiswa[groupKey].mapelNilai[namaMapel] = angka;
      }
    }
  });

  const siswaList = Object.values(mapSiswa).map(s => {
    const jumlah = s.nilaiList.reduce((a, b) => a + b, 0);
    const rata = s.nilaiList.length > 0 ? Number((jumlah / s.nilaiList.length).toFixed(2)) : null;
    const tier = tentukanTier(rata);
    return { ...s, jumlah, rata, tier };
  });

  siswaList.sort((a, b) => String(a.nis).localeCompare(String(b.nis), undefined, { numeric: true }));

  const daftarMapelFinal = [
    ...MAPEL_BAKU.filter(m => setMapel.has(m) || (sumber || []).some(r => String(r.mapel || "").trim().toUpperCase() === m)),
    ...Array.from(setMapel).filter(m => !MAPEL_BAKU.includes(m))
  ];
  const adaMapelBaku = MAPEL_BAKU.some(m => setMapel.has(m));
  const daftarMapel = adaMapelBaku ? [...new Set([...MAPEL_BAKU, ...Array.from(setMapel)])] : Array.from(setMapel);

  return {
    siswaList,
    daftarMapel
  };
}

function renderGrafikTier(daftar) {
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

function renderTierBsan() {
  const sem = document.getElementById("tierSemester")?.value || "semua";
  const rombel = document.getElementById("tierRombel")?.value || "semua";
  const cari = (document.getElementById("tierCari")?.value || "").trim().toLowerCase();
  const tierFilter = document.getElementById("tierFilter")?.value || "semua";

  let { siswaList } = susunDataSiswaLeger(window.rawLeger || rawLeger, { sem, rombel, cari });

  const tf = String(tierFilter || "semua").toLowerCase();
  if (tf !== "semua") {
    siswaList = siswaList.filter(s => {
      if (tf.includes("tier1") || tf.includes("tier 1") || tf.includes("pintar")) return s.rata !== null && s.rata >= 85;
      if (tf.includes("tier2") || tf.includes("tier 2") || tf.includes("sedang")) return s.rata !== null && s.rata >= 75 && s.rata < 85;
      if (tf.includes("tier3") || tf.includes("tier 3") || tf.includes("bimbingan")) return s.rata !== null && s.rata < 75;
      return true;
    });
  }

  const periodeTampil = sem && sem !== "semua" ? sem : (siswaList?.[0]?.semester || "Semua Tahun / Semester");
  const rombelLabel = rombel === "semua" ? "Semua Rombel" : rombel;
  const headerTier = document.getElementById("headerPeriodeTier");
  if (headerTier) {
    headerTier.textContent = `Tahun & Semester: ${periodeTampil} • Rombel: ${rombelLabel}`;
  }

  renderGrafikTier(siswaList);

  const tbody = document.getElementById("tbodyTierBsan");
  if (!tbody) return;
  if (siswaList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#64748b; padding:12px;">Tidak ada data siswa yang sesuai filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = siswaList.map((s, idx) => `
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

function renderLegerDkn() {
  const sem = document.getElementById("dknSemester")?.value || "semua";
  const rombel = document.getElementById("dknRombel")?.value || "semua";
  const cari = (document.getElementById("dknCari")?.value || "").trim().toLowerCase();

  const { siswaList, daftarMapel } = susunDataSiswaLeger(window.rawLeger || rawLeger, { sem, rombel, cari });

  const periodeTampil = sem && sem !== "semua" ? sem : (siswaList?.[0]?.semester || "Semua Tahun / Semester");
  const rombelLabel = rombel === "semua" ? "Semua Rombel" : rombel;

  const headerDkn = document.getElementById("headerPeriodeDkn");
  if (headerDkn) {
    headerDkn.textContent = `Tahun & Semester: ${periodeTampil} • Rombel: ${rombelLabel} • Urut NIS • ${daftarMapel.length} Mapel`;
  }

  const subKop = document.getElementById("subKopPrint");
  if (subKop) {
    subKop.textContent = `Tahun / Semester: ${periodeTampil} • Rombel: ${rombelLabel} • Urut NIS`;
  }

  const thead = document.getElementById("theadLegerDkn");
  if (thead) {
    thead.innerHTML = `
      <tr>
        <th>No</th>
        <th>NIS</th>
        <th>Nama Siswa</th>
        <th>Rombel</th>
        ${daftarMapel.map(m => `<th style="white-space:nowrap;">${m}</th>`).join("")}
        <th>Rata-Rata</th>
      </tr>
    `;
  }

  const tbody = document.getElementById("tbodyLegerDkn");
  if (!tbody) return;

  const totalKolom = 5 + daftarMapel.length;
  if (siswaList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${totalKolom}" style="text-align:center; color:#64748b; padding:12px;">Tidak ada data leger siswa yang sesuai filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = siswaList.map((s, idx) => `
    <tr>
      <td style="text-align:center;">${idx + 1}</td>
      <td style="text-align:center; font-weight:600;">${s.nis}</td>
      <td>${s.nama}</td>
      <td style="text-align:center;">${s.rombel}</td>
      ${daftarMapel.map(m => {
        const val = s.mapelNilai?.[m];
        return `<td style="text-align:center;">${val !== undefined ? val : "-"}</td>`;
      }).join("")}
      <td style="text-align:center; font-weight:700;">${s.rata !== null ? s.rata.toFixed(1) : "-"}</td>
    </tr>
  `).join("");
}

function cetakLeger() {
  renderLegerDkn();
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

const PETA_MENU = {
  "tier-bsan": "cardTierBsan",
  "leger-dkn": "cardLegerDkn",
  "import-leger": "cardImportLeger",
  "baca-d1": "cardBacaD1",
  "import-csv": "cardImport",
  "pengumuman": "cardPengumuman",
  "akun": "cardAkun",
  "nilai-siswa": "panelSiswa",
  "password": "cardPassword"
};

function aturHakAksesMenu() {
  pastikanTombolMenuBacaD1Ada();
  pastikanPanelBacaD1Ada();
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

  if (kodeMenu === "baca-d1") bacaInputD1();
  if (kodeMenu === "tier-bsan") renderTierBsan();
  if (kodeMenu === "leger-dkn") renderLegerDkn();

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

async function initDashboard() {
  try {
    pastikanTombolMenuBacaD1Ada();
    pastikanPanelBacaD1Ada();
    pastikanTombolAksesCepatD1Ada();
    perbaruiInfoUser();
    aturHakAksesMenu();
    const menuAwal = String(user?.role || "").toLowerCase() === "siswa" ? "nilai-siswa" : "tier-bsan";
    pilihMenu(menuAwal);
    perbaruiInfoUser();
    await Promise.allSettled([
      muatPengumumanAdmin(),
      muatNilaiSiswa(),
      muatDataAdminStaf()
    ]);
    perbaruiInfoUser();
  } catch (err) {
    console.error("Init dashboard error:", err);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initDashboard();
  });
} else {
  initDashboard();
}


let lastRawD1Payload = null;
let lastD1Rows = [];

function pastikanPanelBacaD1Ada() {
  if (document.getElementById("cardBacaD1")) return;
  const targetParent =
    document.getElementById("cardTierBsan")?.parentElement ||
    document.getElementById("panelAdminStaf") ||
    document.querySelector("main") ||
    document.body;

  const section = document.createElement("div");
  section.id = "cardBacaD1";
  section.className = "card";
  section.style.display = "none";
  section.style.background = "#ffffff";
  section.style.border = "1px solid #cbd5e1";
  section.style.borderRadius = "10px";
  section.style.padding = "18px";
  section.style.marginTop = "14px";

  section.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px;">
      <div>
        <h3 style="margin:0; color:#0f172a;">🗄️ Baca Input D1 (Cek Isi Database Nilai)</h3>
        <small style="color:#475569;">Membaca langsung data yang sudah masuk ke tabel nilai di Cloudflare D1 sebelum diolah ke 3 Tier &amp; Leger DKN.</small>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" onclick="bacaInputD1()" class="btn" style="background:#1e3a8a; color:#ffffff; padding:8px 14px; border:none; border-radius:6px; cursor:pointer; font-weight:600;">🔄 Muat Ulang Data D1</button>
        <button type="button" onclick="terapkanD1KeTierDanLeger()" class="btn" style="background:#15803d; color:#ffffff; padding:8px 14px; border:none; border-radius:6px; cursor:pointer; font-weight:600;">📊 Kirim ke 3 Tier &amp; Leger</button>
      </div>
    </div>
    <div id="statusBacaD1" style="padding:10px 12px; border-radius:6px; background:#f8fafc; border:1px solid #e2e8f0; color:#0f172a; font-size:13px; margin-bottom:12px;">
      Klik "Muat Ulang Data D1" untuk memeriksa isi data nilai pada database D1.
    </div>
    <div style="overflow-x:auto;">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead>
          <tr style="background:#1e293b; color:#ffffff;">
            <th style="padding:8px; text-align:center;">No</th>
            <th style="padding:8px; text-align:left;">NIS</th>
            <th style="padding:8px; text-align:left;">Nama Siswa</th>
            <th style="padding:8px; text-align:center;">Kelas / Rombel</th>
            <th style="padding:8px; text-align:left;">Semester</th>
            <th style="padding:8px; text-align:center;">Mapel</th>
            <th style="padding:8px; text-align:center;">Nilai</th>
          </tr>
        </thead>
        <tbody id="tbodyBacaD1">
          <tr><td colspan="7" style="text-align:center; color:#64748b; padding:14px;">Belum memuat data D1.</td></tr>
        </tbody>
      </table>
    </div>
  `;

  targetParent.appendChild(section);
}

function pastikanTombolMenuBacaD1Ada() {
  const sidebar = document.getElementById("sidebarMenu");
  if (!sidebar) return;
  if (sidebar.querySelector('[data-menu="baca-d1"]')) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nav-item";
  btn.dataset.menu = "baca-d1";
  btn.dataset.roles = "admin,staf";
  btn.innerHTML = `<span>🗄️ Baca Input D1</span>`;
  btn.style.display = "flex";
  btn.style.alignItems = "center";
  btn.style.gap = "8px";
  btn.style.width = "100%";
  btn.style.textAlign = "left";
  btn.style.padding = "10px 12px";
  btn.style.marginTop = "6px";
  btn.style.border = "1px solid #cbd5e1";
  btn.style.borderRadius = "8px";
  btn.style.background = "#eff6ff";
  btn.style.color = "#1e3a8a";
  btn.style.fontWeight = "600";
  btn.style.cursor = "pointer";
  btn.onclick = () => pilihMenu("baca-d1");

  const importBtn = sidebar.querySelector('[data-menu="import-leger"]');
  if (importBtn && importBtn.parentNode) {
    importBtn.parentNode.insertBefore(btn, importBtn.nextSibling);
  } else {
    sidebar.appendChild(btn);
  }
}

async function bacaInputD1() {
  pastikanPanelBacaD1Ada();
  pastikanTombolMenuBacaD1Ada();

  const statusEl = document.getElementById("statusBacaD1");
  const tbody = document.getElementById("tbodyBacaD1");
  if (statusEl) {
    statusEl.style.background = "#eff6ff";
    statusEl.style.color = "#1e3a8a";
    statusEl.textContent = "⏳ Membaca data nilai langsung dari database D1...";
  }

  const endpoints = [
    "/api/admin/leger",
    "/api/leger",
    "/api/nilai",
    `/api/siswa/nilai?nis=${encodeURIComponent(user.username)}`
  ];

  try {
    let terpilih = null;
    let kandidatArray = [];

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, {
          headers: {
            "Content-Type": "application/json",
            "X-Admin-User": user.username,
            "X-User-Role": user.role || ""
          }
        });
        if (!res.ok) continue;
        const payload = await res.json();
        const arr = [
          payload?.rows,
          payload?.allRows,
          payload?.data,
          payload?.items,
          payload?.records,
          payload?.results,
          payload?.nilai
        ].find(item => Array.isArray(item)) || [];

        if (!terpilih) {
          terpilih = { ep, payload };
          kandidatArray = arr;
        }
        if (arr.length > 0) {
          terpilih = { ep, payload };
          kandidatArray = arr;
          break;
        }
      } catch (_) {}
    }

    lastRawD1Payload = terpilih?.payload || null;
    console.log("Baca Input D1:", terpilih?.ep, terpilih?.payload);

    lastD1Rows = kandidatArray.map(normalisasiBarisLeger).filter(Boolean);
    rawLeger = lastD1Rows;
    window.rawLeger = lastD1Rows;

    const unikNis = new Set(lastD1Rows.map(r => r.nis).filter(Boolean));
    const unikKelas = [...new Set(lastD1Rows.map(r => r.kelas).filter(Boolean))];
    const unikSem = [...new Set(lastD1Rows.map(r => r.semester).filter(Boolean))];
    const unikMapel = [...new Set(lastD1Rows.map(r => r.mapel).filter(Boolean))];

    if (statusEl) {
      statusEl.style.background = lastD1Rows.length > 0 ? "#f0fdf4" : "#fef2f2";
      statusEl.style.color = lastD1Rows.length > 0 ? "#166534" : "#991b1b";
      statusEl.innerHTML =
        `<strong>Total Baris D1 Terbaca:</strong> ${lastD1Rows.length} baris | ` +
        `<strong>Siswa (NIS unik):</strong> ${unikNis.size} | ` +
        `<strong>Kelas:</strong> ${unikKelas.join(", ") || "-"} | ` +
        `<strong>Semester:</strong> ${unikSem.join(", ") || "-"} | ` +
        `<strong>Mapel:</strong> ${unikMapel.join(", ") || "-"}` +
        (lastD1Rows.length === 0 ? `<br><small>Catatan: Endpoint /api/admin/leger mengembalikan 0 baris. Cek konsol D1 atau route /api/admin/leger di worker.js.</small>` : "");
    }

    if (tbody) {
      if (lastD1Rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#991b1b; padding:14px;">0 baris terbaca dari D1.</td></tr>`;
      } else {
        const cuplikan = lastD1Rows.slice(0, 50);
        tbody.innerHTML = cuplikan.map((r, idx) => `
          <tr style="border-bottom:1px solid #e2e8f0; background:${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
            <td style="padding:7px; text-align:center;">${idx + 1}</td>
            <td style="padding:7px; font-family:monospace;">${r.nis || "-"}</td>
            <td style="padding:7px;">${r.nama_siswa || "-"}</td>
            <td style="padding:7px; text-align:center;">${r.kelas || "-"}</td>
            <td style="padding:7px;">${r.semester || "-"}</td>
            <td style="padding:7px; text-align:center; font-weight:600;">${r.mapel || "-"}</td>
            <td style="padding:7px; text-align:center; font-weight:700;">${r.nilai ?? "-"}</td>
          </tr>
        `).join("") + (lastD1Rows.length > 50 ? `<tr><td colspan="7" style="text-align:center; color:#475569; padding:8px;">Menampilkan 50 baris pertama dari total ${lastD1Rows.length} baris D1.</td></tr>` : "");
      }
    }
  } catch (err) {
    if (statusEl) {
      statusEl.style.background = "#fef2f2";
      statusEl.style.color = "#991b1b";
      statusEl.textContent = `❌ Gagal membaca D1: ${err.message}`;
    }
  }
}

function terapkanD1KeTierDanLeger() {
  const sumber = lastD1Rows.length > 0 ? lastD1Rows : (window.rawLeger || rawLeger || []);
  rawLeger = sumber;
  window.rawLeger = sumber;
  isiDropdownFilterLeger(sumber);
  renderTierBsan();
  renderLegerDkn();
  pilihMenu("tier-bsan");
}


function pastikanTombolAksesCepatD1Ada() {
  if (document.getElementById("btnAksesCepatD1")) return;
  const host =
    document.getElementById("cardTierBsan") ||
    document.getElementById("panelAdminStaf") ||
    document.body;

  const bar = document.createElement("div");
  bar.id = "btnAksesCepatD1";
  bar.style.display = "flex";
  bar.style.flexWrap = "wrap";
  bar.style.justifyContent = "space-between";
  bar.style.alignItems = "center";
  bar.style.gap = "8px";
  bar.style.padding = "10px 14px";
  bar.style.marginBottom = "12px";
  bar.style.background = "#eff6ff";
  bar.style.border = "1px solid #93c5fd";
  bar.style.borderRadius = "8px";

  bar.innerHTML = `
    <span style="font-size:13px; color:#1e3a8a; font-weight:600;">
      🗄️ Pemeriksaan Data Database D1:
    </span>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button type="button" onclick="pilihMenu('baca-d1')" style="background:#1e3a8a; color:#ffffff; border:none; border-radius:6px; padding:7px 12px; font-size:12px; font-weight:600; cursor:pointer;">
        🗄️ Buka Baca Input D1
      </button>
      <button type="button" onclick="muatDataAdminStaf()" style="background:#0f766e; color:#ffffff; border:none; border-radius:6px; padding:7px 12px; font-size:12px; font-weight:600; cursor:pointer;">
        🔄 Muat Ulang Data D1
      </button>
    </div>
  `;

  host.insertBefore(bar, host.firstChild);
}
