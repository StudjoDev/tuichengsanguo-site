# 推城三國 官方網站

https://tuichengsanguo.com

繁中首頁沿用遊戲 repo 的台灣首發版面。現行官網以本 repo 為準，由 GitHub Pages 發布。

修改語言或下載頁內容時，先編輯 `_site_source/locales.json` 或 `_site_source/landing.html`，再執行 `python3 _site_source/render.py`。提交前可用 `python3 _site_source/render.py --check` 檢查頁面與站點地圖是否同步。其他遊戲的客服與隱私頁各自在原有目錄維護。

戰帖以 `_site_source/duel.html` 和 `duel/messages.mjs` 為來源。執行 `node _site_source/render-duel.mjs` 產生八語靜態頁。首頁與 sitemap 仍用上述 Python 指令產生。提交前另跑 `node _site_source/render-duel.mjs --check`、`node _site_source/test-duel.mjs` 及 `node _site_source/test-campaign.mjs`。戰帖網址依語言分目錄，保留舊版 lang 查詢參數，分數只放在網址片段與玩家主動分享的文字中。

招募攻略由 _site_source/guide.py 和 roster.json 產生。遊戲關卡或翻譯改動後，用 python3 _site_source/sync_roster.py /path/to/three-kingdoms-cats 更新，再執行 python3 -B _site_source/render.py。安裝 Playwright 和 Chrome 的環境可跑 node _site_source/test-guide.cjs，全部請求指向本機檔案。一般攻略來源為 intl18_roster_語系，主動複製連結帶 via=roster，兩店對應 intl18_friend_roster。連結只帶語系、固定來源和武將代號，未帶訪客資訊。標記表示下載連結的來源，不保證取得或收入。

選定武將後，戰術旁的下載入口沿用頁首雙店來源。支援系統分享的瀏覽器可由玩家按鍵傳送武將提示和 ?via=rostershare#武將代號，對應 intl18_friend_rostershare。取消不讀寫剪貼簿，拒絕時顯示可手動複製的原有 via=roster 連結。兩種來源只辨識連結形式，不能推定傳送成功。

好友邀請下載來源用固定的 `?via=invite`。從首頁進戰帖、切換語言、返回首頁時，沒有有效比分就保留 `intl18_friend_invite`。新分享的戰帖不帶邀請來源，有效比分依輸入或分享方式歸因。勿把遊戲好友碼寫入網址。這是下載入口統計，不能據此發放軍資或判定配對成功。用 `node _site_source/test-invite-path.cjs` 在本機 Chrome 回歸八語首頁、戰帖與兩商店連結。

各語系首頁加上 #update 即可直接說明舊玩家如何更新及恢復購買。選單名稱沿用本傳翻譯。未帶已登記來源時，該區雙店按鈕使用 intl18_update。其他商店按鈕保留原有來源。來源不能證明完成更新或購買。用 node _site_source/test-update.cjs 驗證八語導覽，設定 SHOTS 目錄可保存 360px 截圖。

戰帖收件人先回首頁再下載時，網址只帶固定的 via=duel_link、duel_native、duel_game、duel_code 或 duel_goal。首頁、語言切換及攻略沿用原戰帖的 intl18_duel_* 活動碼，不帶分數、好友碼或追蹤識別碼。由首頁重新開戰帖不還原好友分數。重新輸入有效比分會改採當次輸入來源。直接瀏覽空白戰帖再回首頁仍使用一般首頁活動碼。用 node _site_source/test-invite-path.cjs 回歸八語與五種入口。

蜀軍 1-1 的首勝提示直接沿用遊戲結算和備戰按鈕的譯文。從武將連結進站時，需挑戰的武將會在下載按鈕前顯示解鎖步驟及武將選單路徑。開局與直接加入的武將不顯示挑戰指示。更新遊戲翻譯時一併執行 sync_roster.py、render.py 和 test-guide.cjs。

八語戰帖載入 `duel/challenge.mjs`。請保留 `duel/duel.mjs` 與 `duel/code.mjs` 的舊版相容性，讓快取的雙語頁面仍能讀取分數。從含正式版 `6bd5727` 歷史的工作樹執行 `node _site_source/test-duel-deploy.cjs`，用 Playwright 和 Chrome 驗證新舊頁面的讀取、比較、分享與重開。

首頁與招募攻略的新模組入口為 `assets/campaign-entry.mjs`。保留正式版 `6bd5727` 的 `assets/campaign.js` 供快取中的一般 script 使用。執行 `node _site_source/test-campaign-deploy.cjs`，用八語舊首頁搭配候選腳本，並與八語新首頁和攻略頁比較。測試限定本機 Chrome，確認兩間商店連結都保留測試來源，未登記的參數不外傳。

12 月 26 日發布版的繁中主視覺直接寫在 index.html，其餘七語由 locales.json 產生。主題「擊敗敵將、收為己用」以蜀 1-2 後的趙雲招募戰為例。群雄 1-3 的呂布、董卓是首勝加入，請保留攻略裡兩種入隊方式的區別。

韓國 GameBus 刊登頁指向繁中根目錄。瀏覽器有提供對應的來源網域或已知刊登網址，且首次進站沒有查詢參數時，顯示韓文入口。切換語言或前往攻略時，只保留固定的 gamebus、referral、ko 三欄，前往商店時使用 intl18_gamebus_ko，Play 另帶頁面語系。來源被瀏覽器隱藏的訪客仍可使用一般語言選單。韓文頁尾連回原刊登頁，不夾帶來源或個人資料。

媒體頁用 python3 -B _site_source/press.py 產出，壓縮檔只含八份文字、實機截圖與公開品牌圖。修改後以同一指令加 --check，另跑 python3 -B _site_source/test-press.py 和 python3 -B _site_source/test-links.py。聯絡、購買還原與隱私說明入口在各語系首頁，英文政策使用 /privacy.html#privacy-en。

## 虎牢關體驗戰

八語首頁從 `trial` 欄位產生免安裝入口，英文網址用 `/play/en.html`。專用入口可加 `?via=x`。舊 `/play/?lang=en` 仍有效，`/play/` 依瀏覽器選語言。分享卡標題、說明、預覽圖及初始文字取自指定語言，網址不帶秒數。支援 11 語，越南、馬來與印尼文結算頁提示本傳可用英文。體驗的數值獨立，沒有廣告、購買、發獎、背景追蹤和登入。分享只限玩家主動操作。商店收到 `intl18_try_來源_語系` 活動標記，不帶計時、點擊識別碼或私人參數。

遊戲專案的 `tools/line_trial/` 是來源，更新時以 `tools/build_line_trial.py --source site` 在獨立資料夾產出，只同步網站版本的 27 份共用檔和 11 份語言頁。另將 11 語的實機橫圖保存在 assets，三種東南亞文字只用於試玩。重新產生首頁與 sitemap 後跑 `node _site_source/test-play.cjs` 及加 `--webkit` 的版本。測試攔截所有網路請求，由本機提供檔案，繁中首頁採系統後備字體。Chrome 測到勝利、分享入口與重玩，不會真的傳送邀請。

### 從招募攻略進入試玩

八語攻略首屏並列趙雲的招募挑戰與呂布的首勝加入。從遊戲已採用的 `assets/hero_display/{zhaoyun,lvbu}/icon_0.png` 取得頭像。關卡、招募條件或頭像版本調整時，請一併核對生成頁面。

執行 `node _site_source/test-guide-trial.cjs` 和 `node _site_source/test-guide-trial.cjs --webkit`，用本機檔案測試六種尺寸、兩種入隊路徑、試玩語系，以及前往雙平台時保留的活動代碼。可用 `GUIDE_SHOTS` 指定截圖資料夾。另有 WebKit 安裝時用 `PLAYWRIGHT_WEBKIT_EXECUTABLE` 指向該版本的啟動檔。

### 媒體試玩

八語媒體頁提供 60 秒網頁體驗，ZIP 只收錄手機版本素材與八語文字資料。八張 `assets/hulao-{zh-hant,zh-hans,en,ja,ko,th,es,pt-br}.jpg` 是各語遊玩時的關羽實際出招，另有 `assets/hulao-ja-lubu.jpg` 供日文目錄展示呂布登場。皆以遊戲專案 `tools/line_trial/capture.cjs` 的 `--wide` 模式擷取。體驗入口 `via=press` 供一般媒體，`via=rocket` 僅供 TEAM ROCKET GAMES，頁面不載入分析工具。

GamerFocus、Gamizm、PLiCy、AlGameExpert、GAMES.GG、IndieGaming.News 的刊登網址在 `assets/attribution.mjs` 以來源和活動碼配對。從首頁、攻略或沒有輸入比分的戰帖進入商店時，保留該活動碼。進入虎牢關試玩只保留 `via=press`，不區分這六家。站外自行改寫或刪除的參數無法用此方法還原。不要把活動碼、測試資料或點擊當作成交。驗證使用 `node _site_source/test-campaign.mjs` 和 `node _site_source/test-play.cjs`。

本傳八語首頁和八語武將招募頁有 [Apple Smart App Banner](https://developer.apple.com/documentation/webkit/promoting-apps-with-smart-app-banners)。只給 app-id，沒有把瀏覽網址、戰帖分數、好友碼或分析標籤交給遊戲，不宣稱能直接跳到指定關卡。iOS 模擬器不會顯示此橫幅。試玩、戰帖、媒體、客服及其他作品的頁面不加入。搜尋站名依 [Google 網站名稱指引](https://developers.google.com/search/docs/appearance/site-names)只在根目錄列出繁體、英文及簡體品牌名。用 `python3 -B _site_source/test-links.py` 檢查。

### 招募攻略分享預覽

八語的 `/guide/` 連結各有一張 1200×630 預覽。社群預覽拿不到網址的 `#武將`，因此每張圖都介紹完整名冊，並列趙雲挑戰及呂布首勝兩種加入方式。分享給朋友的網址仍保留選定的武將。圖中標題、角色、關卡和條件由產生後的攻略頁讀取，不另抄譯文。圖片使用網站既有肖像與主視覺，僅供預覽，不會由一般頁面額外載入。

更新標題、招募範例或相關素材後，先執行 `python3 -B _site_source/render.py`，再執行 `node _site_source/render-guide-cards.cjs` 重新輸出八張圖，最後執行 `node _site_source/test-guide.cjs` 檢查各語的圖片解碼、尺寸、替代文字與分享路徑。產圖與測試使用 Playwright 和本機 Chrome。用 `GUIDE_CARD_DIR` 可在正式輸出前檢視草稿。
