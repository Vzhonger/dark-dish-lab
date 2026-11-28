/* 黑暗食验室 · 可选本地 AI（Ollama）接入
 * 默认关闭，离线模板兜底；仅 file:// 与 http://localhost 下允许请求本地 11434 端口，
 * 避免 GitHub Pages 的 HTTPS 页面因混合内容被浏览器拦截。 */
(function () {
  'use strict';
  const P = window.DarkLabPersonas;
  let enabled = false;

  function setEnabled(v) { enabled = !!v; }
  function isEnabled() { return enabled; }
  function available() { return location.protocol === 'file:' || location.protocol === 'http:'; }

  async function comment(key, name, item, seed) {
    const fallback = P.comment(name, item, key, seed);
    if (!enabled || !available()) return fallback;
    const persona = P.PERSONAS[key] || P.PERSONAS.yuan;
    const facts = [name].concat((item && item.tags) || [], (item && item.region) || [],
      item && item.era ? [item.era] : []).join('、');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch('http://127.0.0.1:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'qwen3:8b',
          system: persona.voice + '只输出一句中文吐槽，不超过50字，不要解释，不要使用markdown，不要提"作为AI"。',
          prompt: '料理台上刚加入：' + facts + '。以' + persona.name + '的身份评论这一手。',
          stream: false,
          options: { temperature: 0.9, num_predict: 80 }
        })
      });
      if (!res.ok) return fallback;
      const data = await res.json();
      const text = String(data.response || '').trim().replace(/[\r\n]+/g, ' ');
      return text && text.length <= 160 ? text : fallback;
    } catch (err) {
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  }

  window.DarkLabAI = { comment, setEnabled, isEnabled, available };
})();
