# 語言學習 App 交接說明

把這個檔案和 `n5-src.zip` 一起丟給新對話，說「接續這個專案」。

**這份只寫現況和規則，開始前讀這份就好。** 以前每次改動的細節在 `語言學習App_改動紀錄.md`（很長，不要整份讀；要改某個功能時用關鍵字搜尋，例如 `grep -n "錯題"`）。做完改動後：紀錄加在改動紀錄的最上面；規則、檔案或架構有變時，才直接改這份對應的段落。

## 專案是什麼

- Langern 是多語言學習 PWA，原本只有日語 N5（GitHub：`chouhug/Langern`，用 GitHub Pages 發布）。名稱「Langern」（2026-11-30 從「Langgern」改名；2026-11-12 從「Vocablearn」改成 Langgern，更早叫「語言學習」；2026-11-30 repo 也改名為 `Langern`，網址 https://chouhug.github.io/Langern/，舊網址不會轉址）。
- 已完成的語言：**日語 N5**（index.html）、**義大利文 A1**（it.html）、**西班牙文 A1**（es.html）、**德文 A1**（de.html）、**俄文 A1**（ru.html）、**英文 B2**（en.html）。
- 每個語言有兩級（日文 N5→N4、義西德俄 A1→A2、英文 B2→C1），見下面「分級」。
- 選單裡的語言全部都能用了。
- 介面是繁體中文，外觀、音效、震動、每輪題數、單字意思、介面語言這些設定，各語言共用。

## 怎麼改（重要）

- **所有頁面（包括日文頁 index.html）都是 `n5src/build.js` 產生的**，不要直接改網站上的 .html。改 `n5src` 裡的原始檔，然後：
  1. `node n5src/build.js n5work`（產生全部頁面；只做某幾頁：`node n5src/build.js n5work ja it`）
  2. 跑測試：`node n5src/test-all.js n5work`（各語言、core.js、sync.js 全部）
  3. `node n5src/build.js n5work --check`：確認網站上的檔案和原始檔一致（有人直接改了 .html 時會列出來）
  4. 把 n5src 和 n5work 重新打包成 n5-src.zip，連同改過的網站檔案一起 commit。
- 網站上的檔案全部平放在 repo 根目錄（GitHub Pages）。原始碼在 repo 根目錄的 `n5-src.zip`（使用者用 iPad 的 GitHub 網頁版上傳時不能上傳資料夾，所以原始碼用 zip 放）。
- 2026-11 起 Claude 可以直接 commit／push 到 `chouhug/Langern` 的 main（使用者要求的）；推完要用 `git ls-remote` 確認 main 真的是新的 commit，並看 GitHub Pages 有沒有部署成功。
- **GitHub Actions**（`.github/workflows/site.yml`「檢查並更新網站」）：每次推到 main 都會解開 n5-src.zip、跑 test-all.js、用 n5src/deploy.js 產生頁面並和網站檔案比對：
  - 一樣 → 不動作（Claude 同時改了 zip 和網站檔案時）。
  - 這次有改 zip、網站檔案不一樣 → 把 zip 產生的檔案複製到根目錄、sw.js 快取版本號加一、用 n5src/pack.py 重新打包 zip（中文檔名用 UTF-8）、commit「自動更新網站：…」、請 GitHub Pages 部署。
  - 這次沒改 zip、網站檔案卻不一樣 → 失敗並列出檔案（有人直接改了網站檔案；不會蓋掉）。
  - 測試沒過 → 失敗，不更新。
  - Actions 頁面手動「Run workflow」→ 一律用 zip 更新網站。
  - 所以**使用者從 iPad 只要上傳新的 n5-src.zip** 就好，網站會自動更新。

## 網站上的檔案（repo 根目錄）

| 檔案 | 說明 |
|---|---|
| index.html | 日語 N5 頁（build.js 用 n5src/ja/ 產生，約 660KB），開頭有 `<script src="lang.js" data-lang="ja">` |
| it.html / es.html / de.html / ru.html / en.html | 由 build.js 產生的義大利文、西班牙文、德文、俄文、英文頁 |
| lang.js | 所有頁共用：第一次使用先選語言、語言選單、語言鎖定（最多幾個語言＋自己寫的理由）、記住上次的語言並自動跳轉、換頁用 location.replace（返回鍵不會跳回上個語言）、鍵盤收起時恢復底部分頁、`html{touch-action:manipulation}`（防止連點放大）；最後一段是「有新版時自動更新」：回到分頁或每 30 分鐘檢查 sw.js，新版接手後分頁在背景就直接重新整理，正在看就在分頁列上方出現「有新版本，點這裡更新」（測試：`node n5src/update-e2e.js n5work`） |
| core.js | 所有頁共用的資料與複習規則：日期（ymd、today、addDays）、shuffle、SRS、spread、blankRec、applyAnswer、pickRound(items, getRec, mode, size, randomOnly)、mergeState、備份碼（packState、unpackState、zipCode、unzipCode）。都是全域函式，日文頁和 lang-app.js 直接用，**改規則只改這裡**。測試：`node n5src/core-test.js n5work` |
| ui.js | 所有頁共用的介面零件：esc、store、ICON、playBtn、iconPlay、verdict(ok, extra, warn)、toast、pillSelect、Sfx（音效）、buzz／testBuzz（震動）、Picker（下拉選單面板）、滑動開關動畫。放在 `<body>` 裡、主程式前面載入；頁面用 `UIKit.bind({ SET, t })` 接上設定（音效 sfx、震動 vib）和介面翻譯（日文頁傳 L，語言頁不傳） |
| sync.js | 所有頁共用的雲端同步（`makeCloud(hooks)`，各頁用 `const Cloud = makeCloud({...})` 建立）。index.html 和 lang-template.html 都在 Firebase 程式庫後面載入 |
| sw.js | 離線快取。自己網站的檔案「網路優先、3 秒逾時用快取」；字體和 Firebase 程式庫「快取優先」。`CACHE = 'n5-vNNN'`（版本號看 sw.js）（CORE 含 sync.js、core.js、ui.js、apple-touch-icon.png；英文對照表 i18n-*.js 不在裡面，用過英文介面才整組存） |
| i18n-ui.js、i18n-lang.js、i18n-<代碼>.js | 英文介面的對照表，由 build.js 從 n5src 的 i18n-ui.js、lang-i18n.js、<代碼>/i18n.js 產生（不要直接改）。**只有介面語言選 English 才載入**；中文介面沒有 `I18N` 變數，程式一律用 `I18`（中文時是 null）。測試：`node n5src/i18n-e2e.js n5work` |
| admin.html | 後台（原始檔 n5src/admin.html，build.js 填入 Firebase 設定）。誰能看由 Firestore 規則的 email 決定，**email 不要寫進 repo**；沒權限時頁面會顯示要貼的規則。測試：`node n5src/admin-e2e.js n5work` |
| manifest.json | 名稱「Langern」（原「Langgern」「Vocablearn」、「語言學習」），`id: ./index.html`（和 start_url 一樣，改了會被當成另一個 App）；圖示 any 和 maskable 分開寫（圖案在安全區內，同一張圖可以兩用） |
| icon-192.png、icon-512.png、apple-touch-icon.png | 藍底＋白色對話框「A」＋黃色對話框「文」 |

## 原始碼（n5-src.zip 解開後）

```
n5src/
  build.js            產生所有頁面：node build.js <輸出資料夾> [ja it es de ru en]；加 --check 只檢查不寫檔
  base.css            所有頁共用的版面和顏色（原本在 index.html 的 <style>）
  shared/             日文頁和語言頁共用的分頁程式（見下面「共用分頁程式」）
  ja/                 日文頁：page.html（HTML 樣板，/*BASESTYLE*/ /*DATA*/ /*APP*/ 由 build.js 填入；Firebase 設定也寫在這裡）
                      第一個 <script>（依序接起來）：kana.js 五十音、kana-strokes.js 假名筆順（KanjiVG）、vocab1.js 單字、grammar-points.js 文法點、
                        engine.js 核心邏輯（斷詞、假名、變化形、句型例句…）、vocab-en.js 英文意思、vocab2.js 第二批單字
                      i18n.js 英文介面對照和例句翻譯（產生成 i18n-ja.js，不在頁面裡）
                      第二個 <script>（依序接起來，是一個大函式）：app.js App 本體、gx-data.js 文法範例和練習題（JA_GX、JA_GX_PATH、JA_GX_ADD）、
                        app-end.js 文法頁和初始化。共用程式用 // @include shared/… 和 // @end 標出位置，中間由 build.js 填
  lang-template.html  語言頁的 HTML 樣板
  lang-app.js         語言頁的共用程式（約 1450 行），用 window.LANGCFG（設定）和 window.LX（各語言引擎與資料）
  lang-style.css      語言頁額外的樣式
  it/  義大利文：config、engine、data1–5、grammar、quiz、gx1–2、gxpath、test
  es/  西班牙文：config、engine、data1–5、grammar、quiz、gx1–2、gxpath、test
  de/  德文：config、engine、data1–5、grammar、quiz、gx1–2、gxpath、test
  en/  英文：config、engine、data1–5、basic（例句用到的基本字，只供點字查詢）、grammar、quiz、gx1–2、gxpath、test
  ru/  俄文：config、engine、data1–5、grammar、quiz、cursive（手寫體筆畫）、gx1–3（文法範例拆解和練習題）、gxpath（文法關卡順序）、test，另有 stress.js（把單字的大寫母音換成重音符號）
n5work/               目前網站上的所有檔案（build.js 的輸出）
```

- 日文頁和語言頁都用 base.css，Firebase 設定從 ja/page.html 拿，所以外觀和帳號完全一致。
- **共用分頁程式**（`n5src/shared/*.js`）：需要用到頁面自己變數的共用程式（例如單字庫分頁）放這裡。build.js 把它複製進：
  - lang-app.js 的 `/*@include shared/檔名*/` 位置（產生語言頁時）
  - ja/app.js、ja/app-end.js 的 `// @include shared/檔名` 和 `// @end shared/檔名` 中間（產生日文頁時）
  所以**這些段落不要直接在產生出來的 .html 改**，改 shared 的檔再跑 build.js。各頁不一樣的地方放在頁面的 `PAGE` 物件（`PAGE.lib` 是單字庫的掛勾，說明在 lib-tab.js 開頭）。
  - `shared/lib-tab.js`：單字庫＋設定分頁（libCounts、renderLib、fillList、entryBtn、libList）。搜尋 doSearch 兩邊差太多，還是各自的。
  - `shared/card-tab.js`：字卡分頁（deck、CARD_SRCS、renderCard、showFlash、updateCardCounts）。錯題合併：來源只有「錯題」「錯題複習」（wrong、wrongReview），選了之後詞性那格換成「全部／單選／填空」（UI.wrongKind、wrongPool、WRONG_KINDS；單字庫清單 lib-tab.js 的 fillList 也共用；舊的 mcWrong 等值會自動換掉；測試 `node n5src/wrong-e2e.js n5work`）。卡片上各頁不同的部分在 `PAGE.card`（詞性、文法按鈕和說明、單字那一行、變化形）；語言頁的 formsLine 留在 lang-app.js。
  - `shared/fill-tab.js`：填空分頁的流程（fillRound、FILL_SRCS、renderFill、nextFillQ、scrollFillTop）。電腦（pointer:fine）：進填空就對焦在框框、焦點跑掉時打字會回到框框、答完按 Enter 一律下一題（fineInput、fillKeepKeys、document 的 keydown；日文聽寫也用；手機不自動對焦；測試 `node n5src/fill-keys-e2e.js n5work`）：選題、送出、判斷、記錄、音效、下一題、手機鍵盤。題目本身由 `PAGE.fill.make(w, R)` 產生（日文：振り仮名、羅馬拼音、假名即時轉換、checkFill；語言頁：answerSpan、重音提醒 markDiff、同義字 synonymOf、答完念例句）。日文的聽寫（renderDict、nextDictQ）還在 index.html，用 `PAGE.fill.alt()` 切過去。日文填空填了同義字（`ja/engine.js` 的 `FILL_SYN`、`fillSynOf`）算對，`check` 回傳 `'syn'`，答完說明兩個字的差別；要加同義字就加一組到 `FILL_SYN`（`ja/other-test.js` 會檢查；瀏覽器 `node n5src/syn-e2e.js n5work`）。
  - `shared/mc-tab.js`：單選分頁的回合管理（mcRound、MC_SRCS、renderMC、nextMCQ）、三種基本題型（看單字選意思、看意思選單字、聽發音選意思），和 emptyWords（沒有題目時的提示，單選、填空、聽寫共用）。一輪的設定用 `PAGE.mc.roundKey()` 判斷（設定變了就重新出題）。特殊題型留在各頁：日文的漢字讀音（nextReadQ）、助詞（nextPartQ）、詞性變化（nextConjQ），語言頁的冠詞／格與性別、介係詞練習句、動詞變化（在 PAGE.mc.question 和 special 裡）。日文頁換日→中／中→日／聽→中會接著同一輪（resetOnMode: false），語言頁換題型會重新出題。
  - `shared/gram-tab.js`：文法關卡（gxKey、gxNeed、gxStages、gxNext、gxRecord、gxPathHTML、gxWhere）、練習題流程（startGxQuiz）、文法點頁（renderGramPoint：說明／看範例／練習題、例句卡片）、openGram 和 data-gram 的點擊。文法列表、變化規則頁、範例拆解（gxExamplesHTML）還是各頁自己的；一題練習題怎麼畫在 `PAGE.gram.quizQ`。gramPane、gramPaneId、gramShow 由各頁宣告。
  - `shared/home-tab.js`：**今天（首頁）**和分頁列。底部 5 個分頁：今天、練習、文法、閱讀、單字庫；「練習」裡的五十音（發音）、字卡、單選、填空在上方的 `#subnav` 切換。`UI.tab` 的值是 home、kana／pron、card、mc、fill、gram、read、lib。`homeSteps()` 決定最該做的事（到期 → 考這一批 → 錯題 → 挑新字），`goPractice(分頁, 來源)` 直接進某個練習，`startTab()`：重新打開 App 到「今天」，同一次使用中重新整理留在原分頁。瀏覽器測試要停在存好的分頁時用 `e2e-stay.js`。測試 `node n5src/home-e2e.js n5work`。
  - `shared/me-card.js`：「今天」最上面的連勝和學習成果（meCardHTML、paintMe）。
  - `shared/news.js`：給使用者看的**更新日誌**。每次更新有使用者感覺得到的改變，就在 `NEWS` 最上面加一句（中文和英文，寫好處、不寫做法）；沒感覺的修正不用寫。
  - `shared/due-badge.js`：到期數字。「今天」分頁上的小數字（所有裝置），和主畫面圖示的數字（`SET.badge`，用 setAppBadge；iPad／iPhone 要加到主畫面並允許通知，Android 不支援）。
  - `shared/report.js`：回報錯誤。先存 `langs:reports`，登入後寫到 `users/{uid}/p/rep` 的 `r.{編號}`（放在 p 底下，現有規則就能寫；沒有 items，同步會當成空的），後台「回報的錯誤」列出來。測試 `node n5src/report-e2e.js n5work`，假的 Firebase 在 `e2e-firebase.js`。
  - `shared/duel.js`：好友對戰（非同步）。資料在 Firestore `duels/{8 碼邀請碼}`：`uids`（最多兩人）、`names`、`known.{uid}.{語言}`（學會的單字 id，不放 `my:` 自訂字）、`rounds.{id}`＝`{l, w, by, r:{uid:[[對錯, 毫秒]…]}}`。一輪 10 題，兩人共同學會的字要 5 個以上；答對而且比較快的人得分；不寫進學習紀錄。讀 `duels` 被拒絕（規則還沒貼）時 `Duel.on` 是 false，首頁不顯示入口。邀請連結 `?duel=邀請碼` 由 lang.js 收進 `langs:join`。規則文字在 admin.html 的 `duelRules`，改資料格式時要一起改，而且要請使用者重貼。
  - `shared/sheet.js`：拉起式面板 Sheet（open、close、isOpen）。
  - `shared/recent.js`：「最近學過」的範圍（選單＝目前的範圍＋自訂天數／字數的面板、recentIds、recentCtl）。
  - `shared/dict.js`：線上查字典（給 mine.js 的表單用）：英文解釋（英文維基詞典）＋中文（中文維基詞典 → AI → 機器翻譯）。
  - `shared/mine.js`：「我的單字」的新增／編輯表單（editMine）。頁面有 `PAGE.mine` 才會出現入口（prefix、lang、name、posOpts、builtin、check、changed）。語言頁和日文頁都有。
  - `shared/tour.js`：首次使用導覽（Tour），各頁的步驟和文字在 `PAGE.tour`。
  - `shared/verb-tip.js`：動詞變化小提醒＋題目置中（VerbTip：tab、check、layout），各頁的 `PAGE.vtip`（pick、html、more）。
  - `shared/streak.js`：每日目標（goalN、GOAL_OPTS）和連勝（renderStreak、dayToast、openStreak）。連勝規則 `streakOf` 在 core.js。
  - `shared/pop-quiz.js`：突擊測驗（Pop：tick、start、plan、show），各頁的設定在 `PAGE.pop`（key、mode、rev、readQ）。填空題用 fill-tab.js 的 `fillQuestion(host, w, R, src, next)`（填空分頁和突擊測驗共用）。
  - `shared/voice.js`：Voice（讀語音、挑聲音、念）和設定裡的語音區 renderVoiceBox。各語言怎麼挑聲音在 `PAGE.voice`（日文會避開 Ichiro、Haruka 這類很機械的舊語音；語言頁看語言代碼、Google 語音和 config.js 的 voiceNames）。`Voice.speak(text, voiceOverride, rate, end)`。一次只唸最新的字：換字、換題、換分頁要呼叫 `Voice.stop()`，過一下才唸用 `Voice.later(text, ms)`，不要自己寫 setTimeout 或直接呼叫 speechSynthesis（測試 `node n5src/voice-e2e.js n5work`）。
- 每個語言有自己的背景插畫（義大利：絲柏、托斯卡尼小鎮；西班牙：風車、橄欖樹；德國：阿爾卑斯雪山、城堡、桁架屋、冷杉；俄羅斯：洋蔥頂教堂、白樺樹、木屋；英文：鐘樓、拱橋、雙層巴士）。
- 測試：`node n5src/it/test.js`（21061 項）、`node n5src/es/test.js`（20974 項）、`node n5src/de/test.js`（31429 項）、`node n5src/ru/test.js`（32586 項）、`node n5src/en/test.js`（19897 項），目前全部通過。
- 單字格式：`[單字, 詞性, 性別, 複數或變化, 中文, 英文, 例句, 例句中文, 填空答案]`。
- 德文的差異：
  - 名詞性別 m／f／n／pl（只有複數，如 Eltern），名詞一律大寫。弱變化名詞（Herr → Herrn）列在 engine.js 的 `WEAK`。
  - 動詞第 4 欄是規格 `key=value;…`：`pp`（過去分詞）、`aux=sein`、`sep`（分離前綴）、`du`（母音變化，er 自動推算）、`er`、`imp`、`nopast`、`noimp`。詞性 v／v-st／v-irr／v-mod；反身動詞寫成 `sich freuen`。
  - 形容詞第 4 欄：`cmp`、`sup`（不含 am）、`att`（名詞前詞幹，如 hoch → hoh）、`nocmp`、`inv`、`pred`。
  - 冠詞題分兩種：只看名詞選 der／die／das（性別題），或從例句挖冠詞（含格的說明，例如「den：Tisch 是陽性單數，這裡是受格」）。雙向介係詞後面不會出另一個格的干擾選項。
  - 填空：變音可以打 ae／oe／ue／ss，算「對但注意拼寫」；名詞小寫開頭也會提醒。
- 俄文的差異：
  - 單字第一欄（原形）有重音符號 U+0301（кни́га），例句和答案不加；比對、查詢、搜尋都會去掉重音、把 ё 當 е（填空 ё 寫成 е 也算對；手機鍵盤長按打出的 á、é 這類拉丁重音字母，或誤打成長得一樣的拉丁字母 a、o、p、c，也都當成俄文字母）。沒重音的 о／а、е／и／я 拼錯算「答對但注意拼寫」（checkAnswer 回傳 accent），拼寫提醒會在正確寫法裡把不一樣的字母畫底線（lang-app.js 的 `markDiff`，各語言都適用）。新增單字時第一欄可以用大寫母音標重音（кнИга），再跑 `node n5src/ru/stress.js` 轉換；專有名詞前面加 ! 並直接寫 \u0301。
  - 名詞第 4 欄是規格：`anim`（有生命）、`gen=`（單數屬格，處理母音脫落 отец → отца）、`pl=`、`gpl=`（複數屬格；子音＋к 結尾一定要寫）、`es`（重音在詞尾，影響 ж ш щ ч ц 後的 о／е 和 ё）、`loc=`（в саду）、`indecl`、`nopl`、`adj`（照形容詞變化：столовая、мороженое）、`sg=`／`plf=`／`ipl=`（整組或個別指定）。名詞自動算出六個格、單複數。
  - 動詞詞性 v1（第一變位）、v2（第二變位）、v-irr。規格：`p=я,ты`（其他人稱自動推出）、`pres=`、`pf`（完成體，變位顯示成將來式）、`pair=`、`past=`、`imp=`、`noimp`、`fut`、`motion=uni／multi`；-ся 動詞的覆寫不寫 -ся。過去式依性別分 4 個形。
  - 形容詞自動處理硬、軟、г к х 後、ж ш щ ч 後和重音在詞尾（-ой）；`cmp=` 或 `nocmp` 必寫；`pred;short=` 是只有短尾形的字（рад、должен、занят）。代名詞、мой、этот、весь、один、третий 等的變格表在 engine.js 的 PRON、DET。
  - 「單選」的第五種題型叫「格與性別」：從例句挖一個名詞選正確的格（介係詞能決定的格不會出成干擾選項），或用 мой／моя／моё 考名詞性別；範圍裡挖不出來時改出 PREP_DRILLS（介係詞與格）。
  - 格的混合練習（`ru/cases.js`，語言包有 `CASE_FRAMES` 才出現）：單選題型「判斷格」只選要用哪一格，填空上方「格的變化」要打出變好的字。句型是人工寫的（每句只有一個格是對的），名詞先從待考、已學會的抽，不夠才用句型清單前面的基本字；六個格穿插、相鄰不同格，一輪最多 12 題，答錯隔 3～5 題換名詞再考。「選字尾」（`makeEndingQuestion`）先寫出是哪一格，選項是同一個字的別種字尾，不出主格；答錯再考時換一個變法一樣的字，答完列出變法一樣的字。作答不寫進單字紀錄（填空那邊算每日題數）。字尾打錯一律算錯（`checkCase`），不套用「注意拼寫」。新增句型：加一行到 `CASE_FRAMES`，名詞必須在單字資料裡；test.js 會檢查。瀏覽器測試：`node n5src/case-e2e.js n5work`。
  - 字母分五組：長得像英文、假朋友、新的子音、其他母音、符號。
- 英文的差異（B2，給已經 B1 的人）：
  - 沒有名詞性別（`LX.GENDER = {}`）：App 不顯示性別、拿掉上方「名」按鈕。單字第 3 欄一律 `-`。
  - 詞性 n、v、v-ph（片語動詞）、adj、adv、conj、prep、pron、expr（片語、搭配）。片語動詞用第一個字變化（give up → gave up），`sep` 表示可以拆開。
  - 第 6 欄是英英解釋：單字意思選 English 就會顯示。
  - 動詞規格 `past=`、`pp=`、`dbl`；常見不規則動詞在 engine.js 的 `IRR`（也給基本字用）。名詞 `pl=`、`unc`（不可數）；形容詞 `cmp=`、`more`、`dbl`、`nocmp`。單字頁的動詞變化用表格（`LX.VERB_TABLE`）：原形、第三人稱單數、過去式、過去分詞、-ing。
  - 以美式拼法為主；填空寫英式拼法（colour、realise、cancelled）也算對。例句可以有縮寫（don't），斷詞把縮寫和連字號的字當一個字。
  - basic.js 是例句裡用到、但不在 B2 單字表裡的基本字（the、go、weather…），只供點字查詢，不出題。測試會檢查例句裡每個字都查得到。
  - 單選第五種題型「介係詞與搭配」只出人工挑選的練習句（`LX.DRILLS_ONLY`），不看題目來源。動詞題問過去式、過去分詞、第三人稱單數或 -ing，干擾選項有規則化的錯誤（stealed）。
  - 發音頁的「字母」改成 32 個音標（`LANGCFG.letterAsIs`、`letterTitle`、`letterNameLabel`），規則是重音、弱讀、-ed／-s 的唸法、連音等。
- lang-app.js 新增的掛勾（語言包有提供才用，義、西不受影響）：`LX.GENDER`、`LX.formsTable`（單字頁變化表）、`LX.demoTable`（規則頁示範表）、冠詞題的 `info`、`checkAnswer` 第三個參數、`LANGCFG.accentNote`。
- 俄文加的掛勾（同樣不影響其他語言）：`LANGCFG.pastPersons`／`sayPast`（過去式表的人稱）、`conjugate().presTab`（完成體的分頁顯示「將來式」）、動詞題的 `label`、`LANGCFG.gramPh`（文法搜尋框提示）、formsTable 也用在代名詞等非動詞、填空提示的字母數支援所有文字（\p{L}）、很長的字（超過 10、14 個字母）字卡字級縮小。（it、es、de 三頁已用新版 lang-app.js 重建。）

## 分級（2026-12-29）

- 第二級的單字寫在 `n5src/<語言>/lv2.txt`（一行一個字，欄位用 ^ 分開，格式寫在 `n5src/lv2.js` 開頭）。改完跑 `node n5src/lv2.js`，產生 `data6.js`（單字）和 `i18n6.js`（例句英文），再 build。**不要直接改 data6.js、i18n6.js**。
- 單字的 `w.lvn`：1＝第一級、2＝第二級；自己新增的字不算。程式在 `shared/level.js`（Level、升級測驗、lvWords），各頁設定在 `PAGE.level`。
- 通過測驗存成一筆紀錄 `<語言>:@lv2`（日文 `v:@lv2`），`s: 'learned'`、`n`＝答對題數；會同步、也在備份碼裡。
- 還沒開放時，第二級的字不會出現在新字、選項、助詞和變化練習、文法例句（用 `lvWords()` 代替 `WORDS`）；搜尋和點字查詢查得到。

## 資料與同步

- 進度存在 localStorage `n5:progress`，Google 登入後同步到 Firestore（程式在 sync.js）：
  - `users/{uid}`：`days`（每天題數）、`dv`（每台裝置每天的題數）、`v: 2`、`updated`。
  - `users/{uid}/p/{語言}-{0~3}`：該語言的單字紀錄 `items`。每個語言分 4 份（id 的 FNV 雜湊 % 4；日文和沒有語言前綴的 id 放 `ja-*`），一份大約只有幾十 KB，離 1 MB 上限很遠。
  - `users/{uid}/use/{YYYY-MM}`：`d.{DD}.{語言_功能}`＝次數（sync.js 的 `Usage`，用 increment 累加；設定 `SET.use === 'off'` 就不記）。只給後台看，不會下載到 App。需要後台規則裡的 use 那一段，沒有也不影響同步。
  - 每次只寫有改到的字（`batch.set(..., { mergeFields: [FieldPath('items', id)] })`，整筆換掉），不再先 get 再整份 set。
  - 舊格式（v1，所有紀錄放在 `users/{uid}.items`）：新版連上時會把它收進分開的文件，再刪掉 `items`；舊版頁面之後又寫回來，也會再搬一次。
  - Firestore 規則如果不允許讀寫 `users/{uid}/p/…`，會自動退回舊的整份格式（console 會出現 `[sync]` 警告）。需要的規則：`match /users/{uid}/{document=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }`（rules_version = '2'）。
  - 測試：sync 的模擬測試在 n5src/sync-test.js（`node n5src/sync-test.js ../n5work/sync.js`）。
- 各語言的 id 有前綴（`it:`、`es:`），日語沒有前綴。
- 設定在 `n5:settings`（共用），語言頁自己的語音設定在 `it:settings`、`es:settings`。
- 語言鎖定設定在 `langs:v1`，上次使用的語言在 `langs:last`。第一次使用時 lang.js 會建立 `langs:v1`：新使用者只開目前這個語言；已經有 `langs:last` 或學習紀錄的人維持以前的預設（日語＋義大利文）。
- **每日目標**：`SET.goal`（共用的 n5:settings，5／10／20／30／50，預設 20），設定在「單字庫 → 設定 → 練習」。`days` 現在留 800 天（連勝要往回算），`dv` 還是 90 天。
- **單選不算每日題數**（2026-11-14）：`record()` 的 mode 是 `'mc'` 時不呼叫 bumpDay（只存紀錄）；單選分頁的特殊題型（日文助詞、詞性變化，語言頁冠詞／格與性別、介係詞練習句）也不算。填空、聽寫、五十音、發音練習、文法練習題照常算。
- 每日題數：`SyncDays`（sync.js）。每台裝置有自己的代號 `n5:dev`，`S.dv[日期][裝置]` 各記各的，`S.days[日期]`＝各裝置加總（和舊數字取大），兩台裝置同一天練不會再算少。`bumpDay()` 用 `SyncDays.bump`，並且會 `Cloud.schedule()`（以前只有題數變動時不會同步）。
- 複習間隔：照遺忘曲線算（`core.js` 的 `sbRight`、`sbWrong`）。`sb`＝大約能記幾天，過了這麼多天還記得的機率降到 90%，那天就到期（7 天以上加 ±15% 隨機）；`hd`＝難度 0～12：填空答錯 +2、單選和聽寫 +1、到期複習答對 -1，越難拉長得越少。沒錯過的字大約是 1／3／7／14／30／60 天，最長 180 天。只有填空答對才算「學會」。答錯縮短到幾天（以前記得越久剩越多）；同一輪再考又錯不會再縮短。到期複習想超過 10 秒才開始寫，答對也不延長（`isSlow`）。`lv` 會跟著 `sb` 算出來，兩個對不起來時以 `lv` 為準，所以直接 `touch({ lv })` 還是有效。
- 答錯的字同一輪隔 3～5 題再考，最多 3 次（core.js `redoLater`，頁面用 mc-tab.js 的 `markRound`；這一輪的 R 要有 `canRedo: true`）。成績只算第一次作答（`roundScore`）。
- 單選的錯誤選項最多放兩個容易搞混的字（core.js `hardOptions`；紀錄的 `cf`＝以前選錯成哪個字）。
- 字卡先遮住意思：`SET.flip`（預設開，`off`＝直接顯示）。測試：`node n5src/memory-e2e.js n5work`。
- 錯題（`w[mode]`）：1＝錯題、2＝以前錯過。答錯 → 1；在任何地方答對一次 → 2（離開錯題）——**填空例外：只有在「填空錯題」答對才 → 2**，在待考、到期複習、突擊測驗答對不會清掉（2026-11-15）；錯題複習答錯 → 回到 1。錯題複習（w＝2）每輪 10 題，依 `rv[mode]`（上次在錯題複習出現的時間）由舊到新抽，同時間的隨機，所以抽過的要等其他字都出過才會再出現。
- 變化錯題（`w.form`，只有俄文填空）：詞對、形不對（`RU.wrongForm`）→ `w.form = 1`，不動 `w.fill`、不降級，到期複習的改成明天再考。只有在來源「變化錯題」（`formWrong`，record 的 source 是 `form`）答對才前進：1 → 2 → 移掉；同一輪再考的不算。在那裡連詞都寫錯就照一般答錯處理。提示只在這個來源給原形。
- 按鈕樣式：要按下去做事的（`.btn`、`.opt`、`.play`、`.chip`）是立體的；切換和瀏覽用的（`.seg`、`.gr-list` 裡的 `.gr-row`、`.entry`、`.hm-list`）是平的，一組一張白卡。新的清單照 `.gr-list` 做，樣式在 base.css 最後一段。
- 練習頁上面的控制列：分頁只畫 `.ctl` 裡的 `<select>`，ui.js 的 `QBar` 把它換成「三個常用來源＋一顆打開面板的按鈕」。改選單就改原本的 `<select>`，不要另外畫按鈕。使用者不喜歡東西藏在一堆下拉選單裡。
- 到期複習每天有上限 `SET.dueCap`（沒選過時預設 50，可選 10／20／30／50／不限，設定頁「練習」）。最容易忘的先出（core.js `sortDue`：晚的天數 ÷ 原本間隔）；今天做過的（`dd`＝今天）也算在上限內，沒做完的明天接著出。單字庫「今天到期」顯示的是今天要做的數量。
- 「已經會了」的字分散在 3～10 天後才第一次複習（原本固定 3 天，一次標很多個會同一天全部到期）。
- 日文頁（index.html）和語言頁（lang-app.js）用同一套規則（core.js）；新欄位 `rv`、`dd` 會跟著 Firestore 同步，但備份碼不含（匯入備份只會少了輪流的順序）。

## 待辦和點子

0. **日文頁和語言頁共用程式（接續第一階段）**：還有 57 個函式兩邊各一份、內容大同小異（renderMC、renderCard、renderFill、renderLib、Voice、Sfx、Picker、startGxQuiz、renderGram…），以及日文頁獨有的功能（五十音、振り仮名、詞性變化、聽寫、English 介面；導覽已共用）。建議順序：
   - ~~第二階段：共用的介面零件搬進 ui.js~~（已完成；Voice 兩邊差比較多，留到第三階段）。
   - 第三階段：分頁逐一合併到 n5src/shared/，差異放在 PAGE。~~單字庫＋設定~~、~~字卡~~、~~填空~~、~~單選~~、~~文法頁~~、~~語音~~（第三階段完成：shared/lib-tab.js、card-tab.js、fill-tab.js、mc-tab.js、gram-tab.js、voice.js）。
   - 注意：「已排除」清單只會有 2026-10-26 以前在日文頁按「排除」的字（那天之後兩邊都沒有排除按鈕）。使用者還沒決定要把排除功能加回來，或在清單是 0 時把它藏起來。
   - ~~最後：把 index.html 拆成 n5src/ja/，由 build.js 產生~~（已完成）。之後可以繼續把兩邊還重複的小工具（posChips、bindPos、progressLine、roundDone、renderChoice、點字查詢面板…）搬到 shared/。
   每一步都要跑：各語言的 test.js、core-test.js、sync-test.js，並在手機寬度實際點過日文頁和至少一個語言頁。

1. **好友即時對戰**：非同步對戰已完成（shared/duel.js，2026-12-30）。還沒做的是兩人同時答題的版本；一樣只用邀請碼，不開放隨機配對陌生人和聊天。
2. **通知**：定時推播需要 Firebase Blaze（要綁付款方式，需要家長協助）＋ Cloud Functions。比較簡單的替代：主畫面圖示顯示到期字數、App 內提醒。
3. ~~假名筆順動畫~~（已完成，見改動紀錄）。之後可以考慮：在「練習」加描寫題。
4. ~~義、西、德填空加特殊字母按鈕~~（已完成：各語言 config.js 的 `keys`，畫面是 lang-app.js 的 letterKeys，按鍵處理在 fill-tab.js）。
5. 選單裡「準備中」的語言可以先藏起來（使用者看到會不舒服）。
6. 義、西頁的英文介面（~~使用導覽~~ 已完成）。
   英文可以再加：更多 B2 單字（目標 800 以上）、片語動詞的專門練習、寫作常用句型。
7. 俄文可以再加：數字的變格（двух、пяти）、形容詞短尾形、更多動詞（運動動詞加前綴：прийти 以外的 выйти、войти）。
8. 德文可以再加：屬格、形容詞受格／與格詞尾的專門練習題。

## 使用者偏好

- 用繁體中文溝通，回覆要直接、好讀。
- 喜歡平面幾何風格的插畫，不喜歡典型 AI 生成圖。
- 使用 iPad 和 Android 手機（三星）測試，畫面要在 360–412px 寬、淺色和深色主題都檢查。
- 交付檔案時，說清楚要上傳哪幾個檔案。

## 閱讀分頁

- 畫面 `n5src/shared/read-tab.js`（六種語言共用），故事資料 `n5src/read/<代碼>.js` → 建置成 `read-<代碼>.js`，打開閱讀才下載；封面 `read-<編號>.webp` 放在 n5work。
- 故事來自 African Storybook／Global Storybooks，只收 CC BY（不收 CC BY-NC，之後要收費才不會有問題）。每篇下面的出處、作者、譯者、授權連結是授權條件，不能拿掉。
- 資料由 `n5src/read/make.py` 產生（來源、篩選規則、錯字修正表都在裡面），要加故事或改字請改這個檔再跑一次。日文讀音用 fugashi 自動標、人工看過一次。
- 語言頁點字用原本的「查字」；日文先對單字庫，對不到就用原形查線上字典（`openReadWord`）。
- 讀完的紀錄存成一筆學習紀錄 `<語言>:@rd<故事編號>`（日文 `v:@rd…`，`n: 1`、狀態留在 new），會跟著 Google 同步、也在備份碼裡，不算進已學會的字。加故事時編號要加進 read-tab.js 的 `READ_IDS`（read-test.js 會檢查）。舊的 `langs:read` 打開 App 時自動搬。小測驗算進每日題數。
- 測試：`read-test.js`（在 test-all.js 裡）、`node n5src/read-e2e.js n5work`。

## 待考要湊滿才開（shared/batch.js）
- `srcPool("learn")` 只回傳已經開考的字；字卡的「待考」（`queued`）是全部。寫測試時要先列入至少 5 個字，或把 `UI.batch` 設成要考的字。
- `UI.batch`（已開考的字）只存在這台裝置，不同步。

## 文法白話課（easy.txt）
- 內容寫在 `n5src/<語言>/easy.txt`（格式寫在 `n5src/easy.js` 開頭），改完跑 `node n5src/easy.js`，會產生 `easy-data.js`（中文）和 `i18n-easy.js`（英文，英文介面才下載）；這兩個檔不要直接改。
- 畫面在 `shared/gram-tab.js` 的 `ezHTML`。沒有 easy.txt 的語言自動顯示原本的說明；新語言寫好 easy.txt 後，把 `easy-data.js` 加進 `build.js` 那個語言的檔案清單。
- 寫法：先講白話，正式名稱放括號；一句話重點不超過 75 個字；例句用學過的簡單字。
- 第二級文法（N4／A2／C1）寫在 `<語言>/gram2.txt`，同一支 `easy.js` 轉換，資料接在 `easy-data.js` 後面；沒有「看範例」拆解，例句直接寫在說明裡。資料檢查是 `gram2-test.js`（加語言代碼會列出每個文法點對到幾句 App 例句）。
- 測試：`easy-test.js`（在 test-all.js 裡）、`easy-e2e.js`（瀏覽器）。
