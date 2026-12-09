// Langern 查字典的 AI 翻譯（Cloudflare Worker）
// 網頁在中文維基詞典查不到中文意思時才會來問這裡：GET /?l=語言代碼&w=單字&en=英文解釋（參考用）
// 回傳 { zh: ['意思1', '意思2'], cached: true/false }。
// - 用 Cloudflare 自己的 Workers AI（env.AI），不需要任何 API 金鑰。
// - 翻過的字存在 KV（env.DICT），所有使用者共用，同一個字只會問 AI 一次。
// - 只接受 Langern 網站（和本機測試）來的請求。
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const LANGS = { ja: '日語', en: '英語', it: '義大利語', es: '西班牙語', de: '德語', ru: '俄語', fr: '法語' };
const ORIGINS = [/^https:\/\/chouhug\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const HAN = /[一-鿿]/;

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const allowed = ORIGINS.some(re => re.test(origin));
    const cors = { 'Access-Control-Allow-Origin': allowed ? origin : 'https://chouhug.github.io', 'Vary': 'Origin', 'Content-Type': 'application/json; charset=utf-8' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
    const out = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: cors });
    if (req.method !== 'GET') return out({ error: 'method' }, 405);
    if (!allowed) return out({ error: 'origin' }, 403);

    const u = new URL(req.url);
    const lang = u.searchParams.get('l') || '';
    const word = (u.searchParams.get('w') || '').trim().replace(/\s+/g, ' ');
    const en = (u.searchParams.get('en') || '').slice(0, 600);
    if (!LANGS[lang] || !word || word.length > 40) return out({ error: 'bad request' }, 400);

    const key = lang + ':' + word;
    if (env.DICT) {
      const hit = await env.DICT.get(key, 'json');
      if (hit) return out({ zh: hit, cached: true });
    }

    const prompt = `你是${LANGS[lang]}→繁體中文（台灣用語）的字典。單字：「${word}」。` +
      (en ? `英文版維基詞典的解釋（參考用）：${en}\n` : '') +
      `請給這個字最常見的 1～3 個中文意思，最常用的放前面。每個意思是字典釋義那樣的短詞，不超過 10 個字，不要加註解、拼音或例句。` +
      `如果是變化形（例如過去式、複數），意思照原形翻，不用說明是哪一種形。如果這不是${LANGS[lang]}的字，回傳空陣列。` +
      `只回傳 JSON，格式：{"zh":["意思1","意思2"]}`;
    let zh = [];
    try {
      const r = await env.AI.run(MODEL, {
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 120, temperature: 0.1,
        response_format: { type: 'json_schema', json_schema: { type: 'object', properties: { zh: { type: 'array', items: { type: 'string' } } }, required: ['zh'] } }
      });
      let v = r && r.response;
      if (typeof v === 'string') { const m = v.match(/\{[\s\S]*\}/); v = m ? JSON.parse(m[0]) : null; }
      zh = (v && Array.isArray(v.zh) ? v.zh : []).map(s => String(s || '').trim()).filter(s => HAN.test(s) && s.length <= 24);
      zh = [...new Set(zh)].slice(0, 3);
    } catch (e) {
      return out({ error: 'ai', detail: String(e && e.message || e).slice(0, 200) }, 502);
    }
    if (env.DICT && zh.length) ctx.waitUntil(env.DICT.put(key, JSON.stringify(zh)));
    return out({ zh, cached: false });
  }
};
