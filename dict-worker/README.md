# Langern 查字典：AI 翻譯 Worker

網頁查字典時，**先查中文版維基詞典**；查不到中文意思才會來問這個 Worker。
Worker 用 Cloudflare 自己的 Workers AI，不需要任何 API 金鑰；翻過的字存在 KV，大家共用，同一個字只問一次。

## 第一次部署（在電腦上，跟 memory-hub 一樣用 wrangler）

1. 把這個資料夾（`dict-worker`）下載到電腦，在裡面開終端機。
2. 建 KV，把印出來的 `id` 貼到 `wrangler.toml` 的 `id = "…"`：
   ```
   npx wrangler kv namespace create DICT
   ```
3. 部署：
   ```
   npx wrangler deploy
   ```
4. 把印出來的網址（像 `https://langern-dict.xxxx.workers.dev`）告訴 Claude，填進 `n5src/shared/dict.js` 的 `DICT_AI_URL`。

## 費用

Workers AI 免費額度每天 10,000 neurons，查一個字大約只用幾個，平常用不完。
超過額度時 Worker 會回錯誤，網頁會自動改用機器翻譯，不會壞掉。

## 測試

部署後在瀏覽器（Langern 網站的分頁）主控台：
```
fetch('https://langern-dict.xxxx.workers.dev/?l=it&w=casa').then(r => r.json())
```
