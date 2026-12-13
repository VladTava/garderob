'use strict';
/* ============ AI-СТИЛИСТ (необязательно) ============
   Включается, когда в Настройках вставлен API-ключ. Без ключа приложение
   подбирает луки само, по правилам (app.js). Ключ хранится только на этом телефоне.
   Провайдеры: anthropic (Claude) и openai (ChatGPT).
   Стилист видит описание вещей (без фото — так дёшево), погоду, сезон и историю,
   и может сам собрать образ: возвращает outfit_ids, приложение показывает картинки. */
const AI = {
  defaults: {anthropic: 'claude-opus-5-5', openai: 'gpt-5-mini'},
  get cfg() { return JSON.parse(localStorage.getItem('ai') || '{}'); },
  set cfg(v) { localStorage.setItem('ai', JSON.stringify(v)); },
  get enabled() { const c = this.cfg; return !!(c.key && c.provider); },

  schema: {type: 'object', additionalProperties: false, required: ['reply', 'outfit_ids'],
    properties: {
      reply: {type: 'string'},
      outfit_ids: {type: 'array', items: {type: 'string'}},
    }},

  systemPrompt(ctx) {
    return [
      'Ты — личный стилист одной девушки. Общаешься по-русски, тепло и коротко (2-4 предложения).',
      'У тебя есть её гардероб (ниже). Когда она просит образ или описывает событие — собери ОДИН образ',
      'ТОЛЬКО из её вещей и верни их id в outfit_ids. Обычно: верх+низ или платье, обувь;',
      'при холоде верхняя одежда; по случаю сумка и аксессуар. Учитывай событие, погоду,',
      'сочетаемость цветов, и не повторяй то, что носили 1-2 дня назад.',
      'Если образ не нужен (просто вопрос/совет) — outfit_ids пустой.',
      'Если для события чего-то не хватает — скажи, чего именно, можно посоветовать что докупить.',
      '',
      `Сегодня: ${new Date().toLocaleDateString('ru-RU', {weekday: 'long', day: 'numeric', month: 'long'})}.`,
      `Погода: ${ctx.weather ? `${ctx.weather.mn}…${ctx.weather.mx}°C, вероятность дождя ${ctx.weather.rain}%` : 'неизвестна'}. Сезон: ${ctx.season}.`,
      `Последние надетые образы: ${JSON.stringify(ctx.history)}`,
      `Гардероб (JSON): ${JSON.stringify(ctx.wardrobe)}`,
    ].join('\n');
  },

  // history: [{role:'user'|'assistant', content:string}] — возвращает {reply, outfit_ids}
  async chat(history, ctx) {
    const c = this.cfg;
    const system = this.systemPrompt(ctx);
    const msgs = history.slice(-20);
    const out = c.provider === 'openai'
      ? await this._openai(c, system, msgs)
      : await this._anthropic(c, system, msgs);
    const known = new Set(ctx.wardrobe.map(i => i.id));
    out.outfit_ids = (out.outfit_ids || []).filter(id => known.has(id));
    return out;
  },

  async _anthropic(c, system, messages) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': c.key,
        'anthropic-version': '2026-10-21',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: c.model || this.defaults.anthropic,
        max_tokens: 16000,
        output_config: {effort: 'low', format: {type: 'json_schema', schema: this.schema}},
        system,
        messages,
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || `Ошибка API ${r.status}`);
    if (j.stop_reason === 'refusal') throw new Error('AI отказался отвечать на этот запрос');
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return JSON.parse(text);
  },

  async _openai(c, system, messages) {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'authorization': `Bearer ${c.key}`},
      body: JSON.stringify({
        model: c.model || this.defaults.openai,
        response_format: {type: 'json_schema', json_schema: {name: 'stylist', strict: true, schema: this.schema}},
        messages: [{role: 'system', content: system}, ...messages],
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || `Ошибка API ${r.status}`);
    return JSON.parse(j.choices[0].message.content);
  },
};
