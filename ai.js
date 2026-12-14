'use strict';
/* ============ AI-СТИЛИСТ (необязательно) ============
   Включается, когда в Настройках вставлен API-ключ. Без ключа приложение
   подбирает луки само, по правилам (app.js). Ключ хранится только на этом телефоне.
   Провайдеры: anthropic (Claude), openai (ChatGPT), deepseek.
   Стилист видит описание вещей (без фото — так дёшево), погоду, сезон и историю,
   и может сам собрать образ: возвращает outfit_ids, приложение показывает картинки. */
const AI = {
  defaults: {anthropic: 'claude-opus-5-5', openai: 'gpt-5-mini', deepseek: 'deepseek-flash'},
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
      'Категория «Пиджаки/кардиганы» носится ТОЛЬКО поверх вещи из «Верх» (майка, футболка, рубашка, топ) или поверх платья —',
      'никогда сама по себе. Добавляй её по случаю и погоде (офис, прохладно — уместно; жарко — обычно не нужно).',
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
    const out = c.provider === 'openai' ? await this._openai(c, system, msgs)
      : c.provider === 'deepseek' ? await this._deepseek(c, system, msgs)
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

  // DeepSeek: OpenAI-совместимый API, JSON-режим (без строгой схемы — формат описан в промпте)
  async _deepseek(c, system, messages) {
    const r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'authorization': `Bearer ${c.key}`},
      body: JSON.stringify({
        model: c.model || this.defaults.deepseek,
        response_format: {type: 'json_object'},
        messages: [{role: 'system', content: system + '\n\nОтвечай строго JSON-объектом: {"reply": "текст ответа", "outfit_ids": ["id", ...]}.'}, ...messages],
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || `Ошибка API ${r.status}`);
    const t = j.choices?.[0]?.message?.content || '';
    try { const o = JSON.parse(t); return {reply: String(o.reply || ''), outfit_ids: Array.isArray(o.outfit_ids) ? o.outfit_ids.map(String) : []}; }
    catch { return {reply: t, outfit_ids: []}; }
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

/* ============ УЛУЧШЕНИЕ ФОТО (Gemini «Nano Banana») ============
   Перерисовывает фото вещи как студийное: разглаживает, ровно, белый фон, «невидимый манекен».
   Ключ — в Настройках, хранится только на телефоне. ~$0.03-0.04 за фото. */
const IMG = {
  models: [
    {id: 'gemini-nano-banana-2.1',       name: 'Nano Banana 2.1 — лучше (≈10 сек)'},
    {id: 'gemini-3.1-flash-lite-image',  name: 'Nano Banana 2 Lite — быстрее, хуже'},
    {id: 'gemini-3-pro-image',           name: 'Nano Banana Pro — лучшее качество, ×4 дороже'},
  ],
  get cfg() { return JSON.parse(localStorage.getItem('img') || '{}'); },
  set cfg(v) { localStorage.setItem('img', JSON.stringify(v)); },
  get enabled() { return !!this.cfg.key; },

  subject: {
    top:    ['top (t-shirt / tank top / shirt / blouse / sweater)', 'shown on an invisible ghost mannequin (natural 3D body shape, no person, no mannequin, no hanger visible)'],
    bottom: ['bottom (trousers / jeans / skirt)', 'shown on an invisible ghost mannequin (natural 3D shape, no person, no mannequin visible)'],
    dress:  ['dress / jumpsuit', 'shown on an invisible ghost mannequin (natural 3D body shape, no person, no mannequin, no hanger visible)'],
    shirt:  ['blazer / cardigan', 'shown on an invisible ghost mannequin, buttoned or neatly open as in the photo (no person, no mannequin, no hanger visible)'],
    outer:  ['outerwear (jacket / coat)', 'shown on an invisible ghost mannequin, closed or neatly open as in the photo (no person, no mannequin, no hanger visible)'],
    shoes:  ['pair of shoes', 'both shoes neatly placed side by side, slight three-quarter front view, clean and polished'],
    bag:    ['bag', 'standing upright with its natural full shape, handles/strap arranged neatly'],
    acc:    ['accessory', 'neatly arranged flat lay'],
  },
  prompt(cat) {
    const [what, how] = this.subject[cat] || this.subject.top;
    return [
      `Turn this photo into a clean professional e-commerce product photo of the SAME ${what}.`,
      'Keep the item exactly as it is: same color and shade, fabric and texture, pattern/print, logos, buttons, zippers, seams, cut, length and proportions. Do not invent, add or remove any details.',
      `Fix only the presentation: remove wrinkles and creases as if freshly ironed/steamed, make it neat and symmetrical, ${how}.`,
      'If a person is wearing the item, remove the person completely. Remove any background objects and artifacts.',
      'Pure white background (#FFFFFF), soft even studio lighting, very subtle soft shadow, front view, item centered and fully in frame with a small margin. No text, no watermark, no props.',
    ].join('\n');
  },

  async _b64(blob) {
    return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
  },
  // parts: [{text}|{blob}] -> Blob картинки
  // Голосовое -> текст (Gemini понимает аудио; DeepSeek — нет, поэтому сначала расшифровываем). ≈0.01 цента.
  async transcribe(blob) {
    const mime = (blob.type || 'audio/mp4').split(';')[0];
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-goog-api-key': this.cfg.key},
      body: JSON.stringify({contents: [{parts: [
        {text: 'Расшифруй это голосовое сообщение дословно, на языке оригинала (обычно русский), с нормальной пунктуацией. Верни только текст, без пояснений. Если речи нет — верни пустую строку.'},
        {inline_data: {mime_type: mime, data: await this._b64(blob)}}]}]}),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || `Ошибка ${r.status}`);
    return (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  },

  async _gen(parts, aspect) {
    const c = this.cfg;
    const model = c.model || this.models[0].id;
    const apiParts = [];
    for (const p of parts) apiParts.push(p.blob ? {inline_data: {mime_type: p.blob.type || 'image/jpeg', data: await this._b64(p.blob)}} : {text: p.text});
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-goog-api-key': c.key},
      body: JSON.stringify({
        contents: [{parts: apiParts}],
        generationConfig: {responseModalities: ['IMAGE'], imageConfig: {aspectRatio: aspect}},
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || `Ошибка Gemini ${r.status}`);
    const out = (j.candidates?.[0]?.content?.parts || []).map(p => p.inlineData || p.inline_data).find(Boolean);
    if (!out) throw new Error('Gemini не вернул картинку' + (j.candidates?.[0]?.finishReason ? ` (${j.candidates[0].finishReason})` : ''));
    const bin = atob(out.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], {type: out.mimeType || out.mime_type || 'image/jpeg'});
  },

  enhance(blob, cat) {
    return this._gen([{text: this.prompt(cat)}, {blob}], '3:4');
  },

  // Подготовка фото для примерок: тот же человек, аккуратная причёска, ровная поза, базовая облегающая одежда
  prepSelfie(blob) {
    return this._gen([{blob}, {text: [
      'Recreate this photo as a clean full-body reference photo of the SAME woman for virtual clothes try-on.',
      'Keep her identity exactly: same face and facial features, skin tone, hair color, natural body shape and build. Do not make her thinner or change her figure.',
      'Improve only: neat, smooth, well-groomed hairstyle (same hair color and roughly the same length), fresh rested look with subtle natural makeup, upright relaxed posture.',
      'Fix camera lens and perspective distortion so body proportions look natural, as if shot with a 85mm lens from chest height.',
      'Standing straight, front view, arms relaxed along the body, full body from head to toe with feet visible.',
      'Wearing simple fitted basics: plain light-grey fitted t-shirt and black leggings, barefoot or plain white sneakers.',
      'Plain light-grey studio background, soft even light, photorealistic. No text, no watermark.',
    ].join('\n')}], '3:4');
  },

  // Примерка: фото человека + фото вещей -> этот же человек в этих вещах
  tryOn(person, items) {
    const names = {top: 'top', shirt: 'blazer / cardigan (worn over the top)', bottom: 'bottom (trousers/skirt)', dress: 'dress', outer: 'outerwear', shoes: 'shoes', bag: 'bag', acc: 'accessory'};
    const parts = [{text: 'Image 1: a photo of a woman.'}, {blob: person}];
    items.forEach((it, i) => { parts.push({text: `Image ${i + 2}: clothing item — ${names[it.cat] || it.cat}.`}); parts.push({blob: it.blob}); });
    parts.push({text: [
      'Create a realistic full-body photo of the SAME woman from image 1 wearing ALL the clothing items from the other images together as one outfit.',
      'Keep her identity exactly: same face, hairstyle, hair color, skin tone, body shape and height proportions.',
      'Keep every clothing item exactly as in its image: same color, fabric, pattern/print, length, cut and details. Do not add other garments except what is needed for modesty. A bag is held in her hand or worn on the shoulder; a hat, glasses, scarf or jewelry are worn naturally.',
      'Natural relaxed standing pose, front view, full body from head to toe with shoes visible, plain light-grey studio background, soft natural light, photorealistic fashion catalogue style. No text, no watermark.',
    ].join('\n')});
    return this._gen(parts, '3:4');
  },
};
