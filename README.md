# 🌿 樹谷樂園大冒險｜台南樹谷園區 3D 探索遊戲

一款以溫馨可愛 **3D 箱庭風格** 打造的網頁探索互動遊戲，帶小學生與親子遊客自由漫步探索 **台南樹谷園區** 21 項真實設施與 4 位原創動物導覽員！

支援 **電腦（滑鼠＋鍵盤）**、**平板（iPad / Android Tablet）** 與 **手機（直向／橫向觸控虛擬搖桿）**，純靜態檔案免架後端，可直接部署至 **GitHub Pages**！

---

## ✨ 遊戲特色
- **21 項真實樹谷園區設施**：
  - 🏛️ **樹谷生活科學館**：戶外恐龍廣場、大廳 AR 導覽站、探索故事屋、A 廳（恐龍與長毛象骨骼）、全新 B 廳（南科考古與光影獵場）、12/13 即將登場 C 廳（歐洲小鎮與 FRC 機器人）、雙特展（豪豬光影 & 夜晚蛙類精靈）
  - 🦙 **樹谷農場**：水豚君 & 蘇卡達象龜、梅花鹿 & 小山羊餵食區、小小萌寵區、迷你馬騎乘場 & 鴕鳥園、森林樹屋溜滑梯、復古小火車 & 小挖土機
  - 🧗 **樹谷探索教育冒險體驗場**：ACCT 安全裝備站、高空平衡木 & 斷橋、蔓藤路、V 型繩閃電步道、空中滑索（Zip Line）、高空跳塔
  - 🍃 **園區生態休閒區**：風之谷生態湖畔、樹谷懷舊餐廳 & 親子烘焙坊
- **雙平台最佳化操作**：
  - **電腦**：`WASD` / `方向鍵` 或直接點擊地面移動、`空白鍵` 互動蓋章、`Tab` 開啟探索護照、`M` 開關小地圖
  - **手機 / 平板**：左下角虛擬搖桿或直接點擊地面走動、右下角自適應 `A` 動作按鈕、直向螢幕自動調整 3D 視野不裁切、支援全螢幕 PWA 加入主畫面

---

## 🚀 上傳到 GitHub 並開啟 GitHub Pages 教學

本資料夾（`github-upload/`）已過濾掉開發中舊檔，**直接把本資料夾內的所有檔案與 `src/` 資料夾上傳到 GitHub 倉庫根目錄即可！**

### 方法一：網頁直接拖曳上傳（最簡單）
1. 登入 GitHub，點擊右上角 **`+`** → **`New repository`**，建立新倉庫（例如 `tree-valley-adventure`），設為 **Public**。
2. 進入新倉庫後點擊 **`uploading an existing file`**。
3. 打開本機的 `github-upload` 資料夾，**全選裡面的所有檔案與資料夾**（包含 `index.html`、`styles.css`、`favicon.svg`、`manifest.webmanifest`、`.nojekyll`、`LICENSE`、`README.md` 與 `src/`）拖曳進 GitHub 上傳區，點擊 **`Commit changes`**。
4. 點擊倉庫上方 **`Settings`** → 左側 **`Pages`**：
   - **Source** 選擇 `Deploy from a branch`
   - **Branch** 選擇 `main`（資料夾選 `/ (root)`）→ 點擊 **`Save`**
5. 等待約 1～2 分鐘，頁面會顯示您的專屬遊戲網址（例如 `https://你的帳號.github.io/tree-valley-adventure/`），就能直接用手機、平板或電腦打開遊玩囉！

### 方法二：使用 Git 指令上傳
```bash
cd github-upload
git init
git add .
git commit -m "Deploy Tree Valley Adventure 3D Web Game"
git branch -M main
git remote add origin https://github.com/你的帳號/tree-valley-adventure.git
git push -u origin main
```
接著同樣到 GitHub 倉庫 **`Settings → Pages`** 啟用 `main` / `/ (root)` 即可上線。

---

## 📄 授權與免責聲明
- 本專案為**非官方教育互動創作**，僅供親子探索與教育展示用途；園區實際開放時間、展覽與體驗規範請以台南樹谷園區及各館方官方公告為準。
- 遊戲內所有 3D 場景、角色模型與音效程式皆為原創編寫並採用 **MIT License** 授權（見 `LICENSE`）；內附 `src/vendor/three.min.js`（Three.js r147）亦依其原 **MIT License** 授權使用。
