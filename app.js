// Bursa Hastanesi Acil — Ridge Regresyon ve Karar Destek Mantığı

const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const GUVEN_Z = { '0.80': 1.2816, '0.90': 1.6449, '0.95': 1.96 };

const durum = {
  veri: [],
  veriKaynagi: 'Varsayılan sentetik veri (14 gün / 336 saat)',
  model: null,
  plan: [],
  seciliSaat: 20,
};

// Sabit tohumlu rastgele sayı üreteci (her açılışta tutarlı sentetik veri)
function tohumluRastgele(tohum) {
  let s = tohum >>> 0;
  return function () {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalRastgele(rnd) {
  const u1 = Math.max(rnd(), 1e-7);
  const u2 = rnd();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// Standart normal dağılımın ters CDF fonksiyonu (Acklam yaklaşımı)
function normInv(p) {
  if (p <= 0.001) return -3.09;
  if (p >= 0.999) return 3.09;
  const a = [
    -39.69683028665376, 220.9460984245205, -275.9285104469687,
    138.357751867269, -30.66479806614716, 2.506628277459239,
  ];
  const b = [
    -54.47609879822406, 161.5858368580409, -155.6989798598866,
    66.80131188771972, -13.28068155288572,
  ];
  const c = [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    0.007784695709041462, 0.3224671290700398, 2.445134137142996,
    3.754408661907416,
  ];
  const pAlt = 0.02425;
  let q;
  if (p < pAlt) {
    q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= 1 - pAlt) {
    q = p - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

// 14 günlük (336 saat) sentetik acil servis verisi (2 Mart 2026 Pzt başlangıçlı)
function sentetikVeriUret() {
  const rnd = tohumluRastgele(20260302);
  const kayitlar = [];
  const baslangic = new Date(2026, 2, 2, 0, 0, 0);

  for (let gunIdx = 0; gunIdx < 14; gunIdx++) {
    const gunAd = GUNLER[gunIdx % 7];
    const haftaSonu = gunAd === 'Cmt' || gunAd === 'Paz';
    const cuma = gunAd === 'Cum';
    const gunSicaklikBaz = 9 + Math.round(Math.sin(gunIdx * 0.65) * 4 + (rnd() - 0.5) * 3);
    const macGunu = (gunAd === 'Cmt' || gunAd === 'Çar') && gunIdx % 2 === 1;

    for (let saat = 0; saat < 24; saat++) {
      const tarih = new Date(baslangic.getTime() + (gunIdx * 24 + saat) * 3600000);
      const yil = tarih.getFullYear();
      const ay = String(tarih.getMonth() + 1).padStart(2, '0');
      const gunNo = String(tarih.getDate()).padStart(2, '0');
      const saatStr = String(saat).padStart(2, '0');

      const sicaklik = Math.round(
        gunSicaklikBaz + 4 * Math.sin(((saat - 8) / 24) * 2 * Math.PI)
      );
      const macVar = macGunu && saat >= 19 && saat <= 23 ? 1 : 0;

      const saatDalgasi =
        24 -
        9 * Math.cos(((saat - 6) / 24) * 2 * Math.PI) +
        3 * Math.cos(((saat - 20) / 24) * 4 * Math.PI);

      const beklenen =
        saatDalgasi +
        (haftaSonu ? 9 : 0) +
        (cuma ? 4 : 0) +
        (10 - sicaklik) * 0.28 +
        macVar * 15;

      const hasta = Math.max(4, Math.round(beklenen + normalRastgele(rnd) * 2.6));

      kayitlar.push({
        zaman: `${yil}-${ay}-${gunNo} ${saatStr}:00`,
        gun: gunAd,
        saat,
        sicaklik,
        mac_var: macVar,
        hasta,
      });
    }
  }
  return kayitlar;
}

function gunNormalize(g) {
  const temiz = g.trim().toLowerCase();
  if (temiz.startsWith('pzt') || temiz.startsWith('pazart')) return 'Pzt';
  if (temiz.startsWith('sal')) return 'Sal';
  if (temiz.startsWith('çar') || temiz.startsWith('car')) return 'Çar';
  if (temiz.startsWith('per')) return 'Per';
  if (temiz.startsWith('cum')) return 'Cum';
  if (temiz.startsWith('cmt') || temiz.startsWith('cumart')) return 'Cmt';
  if (temiz.startsWith('paz')) return 'Paz';
  return 'Pzt';
}

function hamOzellikler(satir) {
  const w1 = (2 * Math.PI * satir.saat) / 24;
  const w2 = (4 * Math.PI * satir.saat) / 24;
  const haftaSonu = satir.gun === 'Cmt' || satir.gun === 'Paz' ? 1 : 0;
  const cuma = satir.gun === 'Cum' ? 1 : 0;
  return [
    Math.sin(w1),
    Math.cos(w1),
    Math.sin(w2),
    Math.cos(w2),
    haftaSonu,
    cuma,
    satir.sicaklik,
    satir.mac_var ? 1 : 0,
  ];
}

// Kısmi pivotlamalı Gauss-Jordan lineer sistem çözücü
function lineerCoz(A, b) {
  const n = b.length;
  const M = A.map((satir, i) => [...satir, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotSatir = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotSatir][col])) {
        pivotSatir = r;
      }
    }
    if (pivotSatir !== col) {
      [M[col], M[pivotSatir]] = [M[pivotSatir], M[col]];
    }
    const pivot = M[col][col];
    if (Math.abs(pivot) < 1e-12) continue;
    for (let c = col; c <= n; c++) M[col][c] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const carpan = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= carpan * M[col][c];
    }
  }
  return M.map((satir) => satir[n]);
}

// Ridge regresyon eğitimi (sabit terim cezalandırılmaz)
function ridgeEgit(veri, lambda = 1.0) {
  const n = veri.length;
  const ozellikSayisi = 8;
  const ham = veri.map(hamOzellikler);

  const ort = Array(ozellikSayisi).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < ozellikSayisi; j++) ort[j] += ham[i][j];
  }
  for (let j = 0; j < ozellikSayisi; j++) ort[j] /= n;

  const ss = Array(ozellikSayisi).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < ozellikSayisi; j++) {
      const fark = ham[i][j] - ort[j];
      ss[j] += fark * fark;
    }
  }
  const sd = ss.map((v) => {
    const s = Math.sqrt(v / Math.max(1, n));
    return s > 1e-8 ? s : 1;
  });

  const p = ozellikSayisi + 1;
  const X = ham.map((satir) => [
    1,
    ...satir.map((deger, j) => (deger - ort[j]) / sd[j]),
  ]);

  const XtX = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty = Array(p).fill(0);

  for (let i = 0; i < n; i++) {
    const y = veri[i].hasta;
    for (let j = 0; j < p; j++) {
      Xty[j] += X[i][j] * y;
      for (let k = 0; k < p; k++) {
        XtX[j][k] += X[i][j] * X[i][k];
      }
    }
  }

  for (let j = 1; j < p; j++) {
    XtX[j][j] += lambda;
  }

  const beta = lineerCoz(XtX, Xty);

  // Eğitim hataları (standart hata σ, MAE, RMSE)
  let hataKareTop = 0;
  let mutlakHataTop = 0;
  const artiklar = [];
  for (let i = 0; i < n; i++) {
    let tahmin = 0;
    for (let j = 0; j < p; j++) tahmin += X[i][j] * beta[j];
    const hata = veri[i].hasta - tahmin;
    artiklar.push({ y: veri[i].hasta, tahmin });
    hataKareTop += hata * hata;
    mutlakHataTop += Math.abs(hata);
  }

  const serbestlik = Math.max(1, n - p);
  const sigma = Math.sqrt(hataKareTop / serbestlik);
  const rmse = Math.sqrt(hataKareTop / n);
  const mae = mutlakHataTop / n;

  return { beta, ort, sd, sigma, rmse, mae, artiklar, lambda };
}

function tahminVeKatkilar(model, satir) {
  const ham = hamOzellikler(satir);
  const katki = ham.map(
    (deger, j) => ((deger - model.ort[j]) / model.sd[j]) * model.beta[j + 1]
  );

  const temel = model.beta[0];
  const saatEtkisi = katki[0] + katki[1] + katki[2] + katki[3];
  const haftaSonuEtkisi = katki[4];
  const cumaEtkisi = katki[5];
  const sicaklikEtkisi = katki[6];
  const macEtkisi = katki[7];
  const hamToplam =
    temel +
    saatEtkisi +
    haftaSonuEtkisi +
    cumaEtkisi +
    sicaklikEtkisi +
    macEtkisi;

  return {
    tahmin: Math.max(0, hamToplam),
    hamToplam,
    temel,
    saatEtkisi,
    haftaSonuEtkisi,
    cumaEtkisi,
    sicaklikEtkisi,
    macEtkisi,
  };
}

function trSayi(deger, basamak = 1) {
  return deger.toFixed(basamak).replace('.', ',');
}

function isaretliSayi(deger, basamak = 1) {
  const on = deger > 0.04 ? '+' : '';
  return `${on}${trSayi(deger, basamak)}`;
}

function parametreleriOku() {
  const gun = document.getElementById('gunSec').value;
  const sicaklik = Number(document.getElementById('sicaklikInput').value);
  const macVar = document.getElementById('macCheck').checked ? 1 : 0;
  const guven = document.getElementById('guvenSec').value;
  const cAz = Math.max(0.1, Number(document.getElementById('cAzInput').value) || 4);
  const cFazla = Math.max(0.1, Number(document.getElementById('cFazlaInput').value) || 1);
  const kapasite = Math.max(1, Number(document.getElementById('kapasiteInput').value) || 8);
  return { gun, sicaklik, macVar, guven, cAz, cFazla, kapasite };
}

function planiHesaplaVeCiz() {
  const p = parametreleriOku();
  document.getElementById('sicaklikDeger').textContent = `${p.sicaklik}°C`;

  const z = GUVEN_Z[p.guven] || 1.6449;
  const qStar = p.cAz / (p.cAz + p.cFazla);
  const zHedef = normInv(qStar);
  const sigma = durum.model.sigma;

  // Eğitim içi kapsama ve asimetrik maliyet
  let kapsanan = 0;
  let maliyetToplam = 0;
  for (const kayit of durum.model.artiklar) {
    const alt = Math.max(0, kayit.tahmin - z * sigma);
    const ust = kayit.tahmin + z * sigma;
    if (kayit.y >= alt && kayit.y <= ust) kapsanan++;

    const hedef = Math.max(0, kayit.tahmin + zHedef * sigma);
    if (kayit.y > hedef) {
      maliyetToplam += p.cAz * (kayit.y - hedef);
    } else {
      maliyetToplam += p.cFazla * (hedef - kayit.y);
    }
  }
  const kapsamaYuzde = (kapsanan / durum.model.artiklar.length) * 100;
  const ortMaliyet = maliyetToplam / durum.model.artiklar.length;

  durum.plan = [];
  let toplamTahmin = 0;
  let toplamHekimSaat = 0;
  let zirveSatir = null;

  for (let saat = 0; saat < 24; saat++) {
    const sonuc = tahminVeKatkilar(durum.model, {
      gun: p.gun,
      saat,
      sicaklik: p.sicaklik,
      mac_var: p.macVar,
    });
    const alt = Math.max(0, sonuc.tahmin - z * sigma);
    const ust = sonuc.tahmin + z * sigma;
    const hedef = Math.max(0, sonuc.tahmin + zHedef * sigma);
    const hekim = Math.max(1, Math.ceil(hedef / p.kapasite));

    const satir = {
      saat,
      gun: p.gun,
      sicaklik: p.sicaklik,
      mac_var: p.macVar,
      tahmin: sonuc.tahmin,
      alt,
      ust,
      hedef,
      hekim,
      kapasite: p.kapasite,
      qStar,
      zHedef,
      guvenPayi: zHedef * sigma,
      katkilar: sonuc,
    };

    durum.plan.push(satir);
    toplamTahmin += sonuc.tahmin;
    toplamHekimSaat += hekim;
    if (!zirveSatir || sonuc.tahmin > zirveSatir.tahmin) zirveSatir = satir;
  }

  // KPI ve metrik kartlarını güncelle
  document.getElementById('kpiTahmin').textContent = Math.round(toplamTahmin);
  document.getElementById('kpiZirve').textContent = `${String(zirveSatir.saat).padStart(2, '0')}:00`;
  document.getElementById('kpiZirveAlt').textContent = `${trSayi(zirveSatir.tahmin, 1)} hasta · ${zirveSatir.hekim} hekim`;
  document.getElementById('kpiHedefQ').textContent = trSayi(qStar, 2);
  document.getElementById('kpiHedefQAlt').textContent = `C_az=${trSayi(p.cAz, 1)} · C_fazla=${trSayi(p.cFazla, 1)}`;
  document.getElementById('kpiHekim').textContent = toplamHekimSaat;

  document.getElementById('metricMae').textContent = trSayi(durum.model.mae, 2);
  document.getElementById('metricRmse').textContent = trSayi(durum.model.rmse, 2);
  document.getElementById('metricSigma').textContent = trSayi(sigma, 2);
  document.getElementById('metricKapsama').textContent = `%${trSayi(kapsamaYuzde, 1)}`;
  document.getElementById('metricMaliyet').textContent = trSayi(ortMaliyet, 2);

  tabloGuncelle(p.guven);
  nedenPaneliGuncelle();
  grafikCiz();
}

function tabloGuncelle(guven) {
  const govde = document.getElementById('planTabloBody');
  const guvenEtiket = document.getElementById('guvenBaslik');
  guvenEtiket.textContent = `%${Math.round(Number(guven) * 100)} Güven Aralığı`;

  govde.innerHTML = durum.plan
    .map((s) => {
      const seciliSinif = s.saat === durum.seciliSaat ? 'secili' : '';
      const yogunSinif = s.hekim >= 6 ? 'yogun' : '';
      return `
        <tr data-saat="${s.saat}" class="${seciliSinif}">
          <td>${String(s.saat).padStart(2, '0')}:00</td>
          <td>${trSayi(s.tahmin, 1)}</td>
          <td>${trSayi(s.alt, 1)} – ${trSayi(s.ust, 1)}</td>
          <td>${trSayi(s.hedef, 1)}</td>
          <td><span class="hekim-rozet ${yogunSinif}">${s.hekim}</span></td>
        </tr>
      `;
    })
    .join('');
}

function katkiSinif(deger) {
  if (deger > 0.04) return 'pozitif';
  if (deger < -0.04) return 'negatif';
  return 'notr';
}

function nedenPaneliGuncelle() {
  const s = durum.plan[durum.seciliSaat] || durum.plan[0];
  const k = s.katkilar;
  const saatYazi = `${String(s.saat).padStart(2, '0')}:00`;

  document.getElementById('nedenBaslik').textContent = `“Neden?” Analizi — ${s.gun} ${saatYazi}`;
  document.getElementById('nedenOzet').textContent =
    `${s.sicaklik}°C, maç ${s.mac_var ? 'var' : 'yok'}. Ridge regresyon katkılarının eğitim ortalamasına göre ayrıştırılmış hâli:`;

  const satirlar = [
    { ad: 'Model ortalaması (sabit terim)', deger: k.temel, sabit: true },
    { ad: `Saat etkisi (${saatYazi})`, deger: k.saatEtkisi },
    { ad: 'Hafta sonu etkisi', deger: k.haftaSonuEtkisi },
    { ad: 'Cuma etkisi', deger: k.cumaEtkisi },
    { ad: `Sıcaklık etkisi (${s.sicaklik}°C)`, deger: k.sicaklikEtkisi },
    { ad: `Maç etkisi (${s.mac_var ? 'Var' : 'Yok'})`, deger: k.macEtkisi },
  ];

  const html = satirlar
    .map(
      (item) => `
      <li class="neden-satir">
        <span>${item.ad}</span>
        <span class="${item.sabit ? 'notr' : katkiSinif(item.deger)}">
          ${item.sabit ? trSayi(item.deger, 1) : isaretliSayi(item.deger, 1)} hasta
        </span>
      </li>
    `
    )
    .join('');

  const toplamHtml = `
    <li class="neden-satir toplam">
      <span>Tahmini hasta</span>
      <span>${trSayi(s.tahmin, 1)} hasta</span>
    </li>
    <li class="neden-satir">
      <span>Planlama tamponu (q* = ${trSayi(s.qStar, 2)})</span>
      <span class="${katkiSinif(s.guvenPayi)}">${isaretliSayi(s.guvenPayi, 1)} hasta</span>
    </li>
    <li class="neden-satir toplam">
      <span>Hedef / Hekim önerisi</span>
      <span>${trSayi(s.hedef, 1)} / ${s.kapasite} → ${s.hekim} hekim</span>
    </li>
  `;

  document.getElementById('nedenListe').innerHTML = html + toplamHtml;
}

function grafikCiz() {
  const canvas = document.getElementById('yogunlukCanvas');
  const kapsayici = canvas.parentElement;
  const genislik = Math.max(300, kapsayici.clientWidth);
  const yukseklik = Math.max(220, kapsayici.clientHeight);
  const dpr = window.devicePixelRatio || 1;

  canvas.width = genislik * dpr;
  canvas.height = yukseklik * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, genislik, yukseklik);

  const pad = { ust: 20, sag: 18, alt: 34, sol: 42 };
  const plotW = genislik - pad.sol - pad.sag;
  const plotH = yukseklik - pad.ust - pad.alt;

  let maxY = 10;
  for (const s of durum.plan) {
    maxY = Math.max(maxY, s.ust, s.hedef);
  }
  maxY = Math.ceil(maxY / 10) * 10;

  const xPos = (saat) => pad.sol + (saat / 23) * plotW;
  const yPos = (deger) => pad.ust + plotH - (deger / maxY) * plotH;

  // Yatay ızgara çizgileri
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const adim = maxY <= 40 ? 10 : maxY <= 80 ? 20 : 25;
  for (let v = 0; v <= maxY; v += adim) {
    const y = yPos(v);
    ctx.strokeStyle = '#e5ecef';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.sol, y);
    ctx.lineTo(genislik - pad.sag, y);
    ctx.stroke();

    ctx.fillStyle = '#5c6f7c';
    ctx.fillText(String(v), pad.sol - 8, y);
  }

  // X ekseni saat etiketleri
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let saat = 0; saat < 24; saat += 2) {
    ctx.fillStyle = '#5c6f7c';
    ctx.fillText(`${String(saat).padStart(2, '0')}`, xPos(saat), pad.ust + plotH + 10);
  }

  // Güven aralığı bandı
  ctx.fillStyle = 'rgba(15, 76, 92, 0.12)';
  ctx.beginPath();
  durum.plan.forEach((s, i) => {
    const x = xPos(s.saat);
    const y = yPos(s.ust);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  for (let i = durum.plan.length - 1; i >= 0; i--) {
    const s = durum.plan[i];
    ctx.lineTo(xPos(s.saat), yPos(s.alt));
  }
  ctx.closePath();
  ctx.fill();

  // Planlama hedefi çizgisi (kesikli)
  ctx.strokeStyle = '#e07a5f';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  durum.plan.forEach((s, i) => {
    const x = xPos(s.saat);
    const y = yPos(s.hedef);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Seçili saat dikey rehberi
  const sx = xPos(durum.seciliSaat);
  ctx.strokeStyle = 'rgba(224, 122, 95, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, pad.ust);
  ctx.lineTo(sx, pad.ust + plotH);
  ctx.stroke();

  // Tahmin çizgisi
  ctx.strokeStyle = '#0f4c5c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  durum.plan.forEach((s, i) => {
    const x = xPos(s.saat);
    const y = yPos(s.tahmin);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Noktalar
  durum.plan.forEach((s) => {
    const x = xPos(s.saat);
    const y = yPos(s.tahmin);
    const secili = s.saat === durum.seciliSaat;
    ctx.beginPath();
    ctx.arc(x, y, secili ? 5.5 : 3, 0, 2 * Math.PI);
    ctx.fillStyle = secili ? '#e07a5f' : '#0f4c5c';
    ctx.fill();
    if (secili) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
}

function csvYukle(dosya) {
  const durumEl = document.getElementById('veriDurum');
  const okuyucu = new FileReader();
  okuyucu.onload = () => {
    try {
      const hamMetin = String(okuyucu.result).replace(/^\uFEFF/, '');
      const satirlar = hamMetin.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (satirlar.length < 11) {
        throw new Error('CSV dosyası başlık satırı dahil en az 11 satır (10 veri satırı) içermelidir.');
      }

      const ayirici = satirlar[0].includes(';') ? ';' : ',';
      const basliklar = satirlar[0].split(ayirici).map((b) => b.trim().toLowerCase());
      const zorunlu = ['zaman', 'gun', 'sicaklik', 'mac_var', 'hasta'];
      const eksik = zorunlu.filter((k) => !basliklar.includes(k));
      if (eksik.length > 0) {
        throw new Error(`Eksik sütun(lar): ${eksik.join(', ')}`);
      }

      const idx = Object.fromEntries(zorunlu.map((k) => [k, basliklar.indexOf(k)]));
      const yeniVeri = [];

      for (let i = 1; i < satirlar.length; i++) {
        const parca = satirlar[i].split(ayirici).map((x) => x.trim());
        const zaman = parca[idx.zaman] || '';
        const saatEslesme = zaman.match(/(\d{1,2}):\d{2}/);
        const saat = saatEslesme ? Number(saatEslesme[1]) : NaN;
        const sicaklik = Number((parca[idx.sicaklik] || '').replace(',', '.'));
        const macVar = Number(parca[idx.mac_var]) ? 1 : 0;
        const hasta = Number((parca[idx.hasta] || '').replace(',', '.'));

        if (
          Number.isNaN(saat) ||
          saat < 0 ||
          saat > 23 ||
          Number.isNaN(sicaklik) ||
          Number.isNaN(hasta) ||
          hasta < 0
        ) {
          continue;
        }

        yeniVeri.push({
          zaman,
          gun: gunNormalize(parca[idx.gun] || 'Pzt'),
          saat,
          sicaklik,
          mac_var: macVar,
          hasta,
        });
      }

      if (yeniVeri.length < 10) {
        throw new Error(`Geçerli satır sayısı yetersiz (${yeniVeri.length}). En az 10 satır gerekir.`);
      }

      durum.veri = yeniVeri;
      durum.veriKaynagi = `${dosya.name} (${yeniVeri.length} satır)`;
      durum.model = ridgeEgit(durum.veri, 1.0);
      durumEl.textContent = `Yüklendi: ${durum.veriKaynagi}`;
      durumEl.classList.remove('hata');
      planiHesaplaVeCiz();
    } catch (err) {
      durumEl.textContent = `Hata: ${err.message}`;
      durumEl.classList.add('hata');
    }
  };
  okuyucu.readAsText(dosya, 'UTF-8');
}

function csvIndir() {
  const baslik = 'saat,gun,sicaklik,mac_var,tahmin,alt_sinir,ust_sinir,hedef_hasta,onerilen_hekim\n';
  const govde = durum.plan
    .map((s) =>
      [
        `${String(s.saat).padStart(2, '0')}:00`,
        s.gun,
        s.sicaklik,
        s.mac_var,
        s.tahmin.toFixed(2),
        s.alt.toFixed(2),
        s.ust.toFixed(2),
        s.hedef.toFixed(2),
        s.hekim,
      ].join(',')
    )
    .join('\n');

  const blob = new Blob(['\uFEFF' + baslik + govde], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bursa-acil-nobet-plani-${durum.plan[0].gun}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function olaylariBagla() {
  ['gunSec', 'sicaklikInput', 'macCheck', 'guvenSec', 'cAzInput', 'cFazlaInput', 'kapasiteInput'].forEach(
    (id) => {
      document.getElementById(id).addEventListener('input', planiHesaplaVeCiz);
      document.getElementById(id).addEventListener('change', planiHesaplaVeCiz);
    }
  );

  document.getElementById('planTabloBody').addEventListener('click', (e) => {
    const satir = e.target.closest('tr[data-saat]');
    if (!satir) return;
    durum.seciliSaat = Number(satir.dataset.saat);
    tabloGuncelle(document.getElementById('guvenSec').value);
    nedenPaneliGuncelle();
    grafikCiz();
  });

  document.getElementById('yogunlukCanvas').addEventListener('click', (e) => {
    const rect = e.target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const plotW = Math.max(1, rect.width - 60);
    const oran = Math.min(1, Math.max(0, (x - 42) / plotW));
    durum.seciliSaat = Math.round(oran * 23);
    tabloGuncelle(document.getElementById('guvenSec').value);
    nedenPaneliGuncelle();
    grafikCiz();
  });

  document.getElementById('ornekBtn').addEventListener('click', () => {
    document.getElementById('gunSec').value = 'Pzt';
    document.getElementById('sicaklikInput').value = 8;
    document.getElementById('macCheck').checked = false;
    durum.seciliSaat = 20;
    planiHesaplaVeCiz();
  });

  document.getElementById('ornekMacBtn').addEventListener('click', () => {
    document.getElementById('gunSec').value = 'Cmt';
    document.getElementById('sicaklikInput').value = 12;
    document.getElementById('macCheck').checked = true;
    durum.seciliSaat = 23;
    planiHesaplaVeCiz();
  });

  document.getElementById('csvInput').addEventListener('change', (e) => {
    const dosya = e.target.files[0];
    if (dosya) csvYukle(dosya);
    e.target.value = '';
  });

  document.getElementById('csvIndirBtn').addEventListener('click', csvIndir);
  window.addEventListener('resize', grafikCiz);
}

function baslat() {
  durum.veri = sentetikVeriUret();
  durum.model = ridgeEgit(durum.veri, 1.0);
  document.getElementById('veriDurum').textContent = `Aktif veri: ${durum.veriKaynagi}`;
  olaylariBagla();
  planiHesaplaVeCiz();
}

document.addEventListener('DOMContentLoaded', baslat);