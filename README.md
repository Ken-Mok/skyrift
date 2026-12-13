# SKYRIFT 裂空戰甲

用動力裝甲守衛香港，飛過維港，清除尖沙咀鐘樓、灣仔會展中心、長洲同大嶼山四個戰區嘅異獸。可自行決定次序。單局有 17 隻敵人，離開戰區再返嚟，已打低嘅敵人唔會重生。

**[下載單檔離線版](https://github.com/Ken-Mok/skyrift/raw/refs/heads/main/SKYRIFT.html)** · [查看遊戲實景](docs/gameplay.jpg)

![尖沙咀鐘樓、灣仔會展、長洲、大嶼山、近戰同大廈倒塌嘅遊戲實景](docs/gameplay.jpg)

## 點玩

下載後，用支援 WebGL 2 嘅瀏覽器開啟 `SKYRIFT.html`，按「開始戰鬥」。建議用電腦配鍵盤、滑鼠，手機打橫玩會有較闊視野。主選單有裝甲庫同操作指南。

| 操作 | 鍵盤或滑鼠 |
| --- | --- |
| 移動、加速 | WASD、Shift |
| 升空、懸停、着陸 | 按住 Space 上升，放手懸停，按住 C 下降 |
| 瞄準 | 點擊戰場後移動滑鼠，亦可拖曳或用方向鍵 |
| 自動鎖敵 | Q 開關 |
| 連射、動力拳 | 左鍵或 J、右鍵或 F |
| 換甲 | 1、2、3 或 R |
| 爆甲震擊、超載衝擊 | X、能量滿 100% 後按 E |
| 地圖、自動飛行 | M 揀目的地，G 飛往目標或取消導航 |
| 暫停 | Esc 或 P |

蒼隼連續命中可以補甲，流星飛得快兼可以加速儲能，熔岩重炮會造成範圍傷害，近戰威力亦較強。爆甲後會有九秒修復時間，期間可以換甲。飛越海面時會自動懸停。手機用左搖桿移動，拖動畫面轉向，按住右邊準星連射。

## 運行及測試

使用 Node.js 22.12 以上。於專案目錄執行 `npm ci` 安裝套件。

- `npm run dev` 啟動 Vite 開發伺服器，預設使用 3000 埠。
- `npm run build` 輸出靜態網站到 dist，預設部署到網站根目錄。
- `npm run offline` 重新產生專案根目錄嘅 `SKYRIFT.html`，內嵌遊戲、封面、字體同授權資料。
- 開發伺服器運行時，`npm test` 測試操作流程。`node test.mjs simulate` 模擬戰鬥至勝利同戰敗。`node test.mjs scenes` 擷取四個戰區、近戰同拆樓畫面。測試使用 Playwright Core，預設使用 /usr/bin/chromium，可設 CHROMIUM_PATH 指定瀏覽器。Linux 截圖輸出至 /tmp。
- `OFFLINE=1 npm test` 直接將單檔版載入 Chromium 測試。

## 範圍

單人遊戲，地圖用壓縮比例重新設計。主要樓宇同部分商舖可以破壞，船、樹、雕像等景物採用簡化碰撞或純裝飾。水面燈光用着色器模擬。重新開始會重置世界，冇跨局存檔。

Three.js 同 Rajdhani 字體授權見 public/THIRD-PARTY.txt。
