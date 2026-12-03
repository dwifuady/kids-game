<img src="assets/icon.svg" width="64" height="64" alt="">

# Maca 🧱⭐

Game 3D berbasis web bergaya **Roblox Obby** yang dirancang khusus untuk **anak usia 4 tahun** yang baru mulai belajar membaca dalam Bahasa Indonesia.

Main langsung di: **https://dwifuady.github.io/maca/**

## Fitur Utama
- **Gameplay 3D ala Roblox Obby**: Karakter blocky (R6-style) dengan tekstur stud plastik khas Roblox, pet melayang lucu, checkpoint bercahaya, jembatan pelangi yang muncul saat jawaban benar, trampolin pantul, bintang emas, dan piala kemenangan.
- **3 Pulau Belajar Membaca Bertahap**:
  1. **Pulau Huruf** — Mengenal huruf vokal & konsonan dasar (`A, I, U, E, O, B`).
  2. **Pulau Suku Kata** — Membaca suku kata terbuka (`BA, BI, BU, MA, SA, KU`).
  3. **Pulau Rakit Kata** — Merakit 2 suku kata menjadi kata utuh (`BOLA`, `BUKU`, `SAPI`) + mainan 3D hadiah.
- **Voiceover Neural Bahasa Indonesia**: Semua 81 dialog sudah di-*pre-generate* dengan suara neural natural (`id-ID-GadisNeural`) agar hangat dan jelas untuk anak, dan bisa digenerate ulang dengan **ElevenLabs** kapan saja (`ELEVENLABS_API_KEY=... npm run generate:voice`).
- **Ramah Anak 4 Tahun**:
  - Kontrol fleksibel: **Keyboard** (`WASD` / tombol Panah, `Spasi` lompat, `E` joget) dan **Layar Sentuh / Mouse** (Joystick virtual kiri + tombol `LOMPAT` & `JOGET` besar di kanan).
  - Tombol **Layar Penuh (Fullscreen)** di pojok kanan atas HUD.
  - Fisika sangat ramah (*auto-respawn* otomatis ke checkpoint tanpa kalah/hukuman).
  - Toggle orang tua untuk huruf besar/kecil (`ABC` / `abc`) dan kustomisasi avatar (baju, celana, kulit, serta 5 topi 3D).

## Cara Menjalankan
```bash
npm install
npm run dev
```
Lalu buka `http://localhost:5173` di browser.
