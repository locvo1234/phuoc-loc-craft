# Phuoc Loc Craft 1.21.0 — Capacitor 6 + GitHub Actions

Dự án đã được hoàn thiện đầy đủ và sẵn sàng đẩy lên GitHub để xuất file **app-debug.apk** tự động.

## Cấu trúc đã đóng gói
- `www/index.html` — Bản game chính đã gắn `<link rel="icon" href="icon.svg">`, Service Worker offline (`./sw.js`) và xử lý an toàn `MP.loadPeerJS()` (kiểm tra `navigator.onLine`, timeout 4.5s, không treo khi mất mạng).
- `www/manifest.json` — Manifest PWA fullscreen ngang.
- `www/icon.svg` — Icon khối đất/cỏ pixel 512×512.
- `www/sw.js` — Service Worker hỗ trợ cache offline.
- `www/vendor/peerjs-fallback.js` — Lớp dự phòng an toàn cho PeerJS khi offline.
- `src_modules/` — 5 module mã nguồn tách riêng (`01_html_css.html` .. `05_game_ui_mp.js`).
- `references/` — Thư mục chờ 4 ảnh tham chiếu (`input_file_0.png` .. `input_file_3.png` nếu bạn muốn lưu kèm).
- `package.json` & `capacitor.config.json` — Cấu hình Capacitor 6 (`com.phuocloc.craft`).
- `.github/workflows/build-apk.yml` — Workflow tự động tạo Android project, vá `AndroidManifest.xml` (`android:screenOrientation="sensorLandscape"`, `android:hardwareAccelerated="true"`, quyền `INTERNET`) và xuất `app-debug.apk`.

## Cách xuất file `app-debug.apk` trên GitHub
1. Tạo một repository mới trên GitHub (ví dụ: `phuoc-loc-craft`).
2. Đẩy toàn bộ nội dung thư mục `phuoc-loc-craft-app-kit/` lên nhánh `main`.
3. Mở tab **Actions** trên GitHub → chọn workflow **Build Android APK (Phuoc Loc Craft)**.
4. Khi chạy xong (~3–5 phút), tải xuống artifact **phuoc-loc-craft-debug-apk** chứa `app-debug.apk`.
