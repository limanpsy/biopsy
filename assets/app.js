(() => {
  const D = window.DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TYPES = ['期刊论文', '综述/荟萃', '会议'];
  const chMap = Object.fromEntries(D.chapters.map(c => [c.id, c]));
  const weeksAsc = [...D.weeks].reverse();
  const state = { q: '', types: new Set(TYPES), range: 'all', src: 'all', empty: false, sec: {}, tab: {} };

  /* ---------- header ---------- */
  $('#h-range').textContent = `${D.weeks.at(-1).s} 至 ${D.weeks[0].e}`;
  $('#gen').textContent = D.gen;
  const st = D.stats;
  $('#stats').innerHTML = [
    [st.total, '去重后条目'], [st.types['期刊论文'], '期刊论文'], [st.types['综述/荟萃'], '综述 / 荟萃'],
    [st.types['会议'], '会议报告 / 摘要'], [D.chapters.length, '章 · 5 篇'], [105, '自然周'],
  ].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');

  /* ---------- filtering ---------- */
  const rangeOk = d => {
    const r = state.range; if (r === 'all') return true;
    if (r === '2024') return d < '2025-01-01';
    const y = r.slice(0, 4), h = r.slice(4);
    return d.startsWith(y) && (h === 'H1' ? d.slice(5, 7) <= '06' : d.slice(5, 7) > '06');
  };
  const terms = () => state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  function match(x) {
    if (!state.types.has(x.type) || !rangeOk(x.date)) return false;
    if (state.src === 'both' ? x.src.length < 2 : state.src !== 'all' && !x.src.includes(state.src)) return false;
    const t = terms(); if (!t.length) return true;
    const hay = (x.title + ' ' + x.cn + ' ' + x.venue + ' ' + x.core + ' ' + x.core2 + ' ' + x.authors + ' ' + x.cite + ' ' + x.sec).toLowerCase();
    return t.every(w => hay.includes(w));
  }
  const hl = s => {
    let h = esc(s); for (const w of terms()) {
      const re = new RegExp(esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      h = h.replace(re, m => `<mark>${m}</mark>`);
    } return h;
  };
  const itemsOf = ch => D.items.filter(x => x.ch === ch && match(x));

  /* ---------- TOC ---------- */
  function renderToc() {
    $('#toc').innerHTML = D.modules.map(m => `<div class="mod">${esc(m.code)} · ${esc(m.title)}</div>` +
      m.chapters.map(id => { const c = chMap[id]; return `<a href="#ch-${id}" data-ch="${id}"><span class="n">${esc(c.code)}</span><span>${esc(c.title.replace(/（.*?）/, ''))}</span><span class="c" id="tc-${id}"></span></a>`; }).join('')).join('');
  }

  /* ---------- outline view ---------- */
  function renderOutline() {
    $('#view-outline').innerHTML = D.modules.map(m => `
      <section class="module" id="${m.id}">
        <div class="module-h"><span class="code">${esc(m.code)}</span><h2>${esc(m.title)}</h2></div>
        <p class="desc">${esc(m.en_title)} — ${esc(m.desc)}</p>
        ${m.chapters.map(id => chapterShell(chMap[id])).join('')}
      </section>`).join('');
    $$('details.ch').forEach(d => d.addEventListener('toggle', () => { if (d.open) fillChapter(+d.dataset.ch); }));
    updateCounts();
  }
  function chapterShell(c) {
    return `<details class="ch" id="ch-${c.id}" data-ch="${c.id}">
      <summary>
        <div class="ch-no">${c.id}</div>
        <div><div class="ch-t">${esc(c.code)}　${esc(c.title)}</div><div class="ch-en">${esc(c.en_title)}</div></div>
        <div class="ch-meta"><b id="cnt-${c.id}">0</b>条进展<div class="spark" id="sp-${c.id}"></div></div>
      </summary><div class="ch-body"></div></details>`;
  }
  function spark(ch) {
    // per-month counts across 25 months
    const months = Array.from({ length: 25 }, (_, i) => { const t = 2024 * 12 + 11 + i; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; });
    const cnt = Object.fromEntries(months.map(k => [k, 0]));
    itemsOf(ch).forEach(x => { const k = x.date.slice(0, 7); if (k in cnt) cnt[k]++; });
    const max = Math.max(1, ...Object.values(cnt));
    return months.map(k => `<i class="${cnt[k] ? '' : 'z'}" style="height:${Math.round(cnt[k] / max * 22)}px" title="${k}: ${cnt[k]} 条"></i>`).join('');
  }
  function updateCounts() {
    let total = 0;
    D.chapters.forEach(c => {
      const n = itemsOf(c.id).length; total += n;
      const a = $('#cnt-' + c.id); if (a) a.textContent = n;
      const t = $('#tc-' + c.id); if (t) t.textContent = n;
      const s = $('#sp-' + c.id); if (s) s.innerHTML = spark(c.id);
    });
    $('#count').textContent = `筛选结果：${total} / ${D.items.length} 条`;
  }

  function fillChapter(id) {
    const d = $('#ch-' + id), body = $('.ch-body', d), c = chMap[id];
    const tab = state.tab[id] || 'prog';
    body.innerHTML = `<div class="sub">
        <button data-t="prog" class="${tab === 'prog' ? 'on' : ''}">近两年周度进展</button>
        <button data-t="ol" class="${tab === 'ol' ? 'on' : ''}">章节大纲与知识点</button></div>
      <div class="pane">${tab === 'ol' ? outlinePane(c) : progressPane(c)}</div>`;
    $$('.sub button', body).forEach(b => b.onclick = () => { state.tab[id] = b.dataset.t; fillChapter(id); });
    $$('.secchips .chip', body).forEach(b => b.onclick = () => { state.sec[id] = b.dataset.s || undefined; fillChapter(id); });
    $$('[data-copy]', body).forEach(b => b.onclick = () => copy(b.closest('.it').querySelector('.cite').textContent));
    $$('[data-gosec]', body).forEach(b => b.onclick = e => { e.preventDefault(); state.tab[id] = 'prog'; state.sec[id] = b.dataset.gosec; fillChapter(id); });
  }

  function outlinePane(c) {
    const counts = {}; D.items.filter(x => x.ch === c.id).forEach(x => counts[x.sec] = (counts[x.sec] || 0) + 1);
    const bm = c.book_mapping || {};
    return `<div class="ol-grid">
      <div>
        <div class="box"><h4>章节概述</h4><p>${esc(c.summary)}</p></div>
        <h4 style="margin:14px 0 4px;font-size:13px;color:var(--muted)">小节与核心知识点</h4>
        ${c.sections.map((s, i) => `<details class="sec" ${i === 0 ? 'open' : ''}><summary><span class="k">§ ${esc(s.code)}</span>${esc(s.title)}<span class="c">${counts[s.code] || 0} 条进展</span></summary>
          <ul>${s.key_points.map(k => `<li>${esc(k)}</li>`).join('')}</ul>
          <p style="margin:0 14px 10px;font-size:12px"><a href="#" data-gosec="${esc(s.code)}">查看本节近两年进展 →</a></p></details>`).join('')}
      </div>
      <div style="display:grid;gap:12px;align-content:start">
        <div class="box"><h4>核心科学问题</h4><ul>${(c.guiding_questions || []).map(q => `<li>${esc(q)}</li>`).join('')}</ul></div>
        <div class="box"><h4>先驱人物</h4><p>${esc(c.pioneer)}</p></div>
        <div class="box"><h4>教材对照</h4><table class="tb">
          <tr><td>李新旺（第3版）</td><td>${esc(bm.li_xinwang || '—')}</td></tr>
          <tr><td>解剖生理学讲义</td><td>${esc(bm.anatomy_notes || '—')}</td></tr>
          <tr><td>国际教材</td><td>${esc(bm.international || '—')}</td></tr></table></div>
        ${c.tb_topics.length ? `<div class="box"><h4>教材页码与关键词（ChatGPT 版）</h4>
          ${c.tb_intro ? `<p style="margin-bottom:6px">${esc(c.tb_intro)}</p>` : ''}
          <table class="tb">${c.tb_topics.map(t => `<tr><td>p.${t.p}</td><td>${esc(t.n)}<br>${t.tags.map(g => `<span class="tag">${esc(g)}</span>`).join('')}</td></tr>`).join('')}</table></div>` : ''}
      </div></div>`;
  }

  function progressPane(c) {
    const all = itemsOf(c.id), sel = state.sec[c.id];
    const items = sel ? all.filter(x => x.sec === sel) : all;
    const chips = `<div class="secchips"><button class="chip" data-s="" aria-pressed="${!sel}">全部小节 · ${all.length}</button>` +
      c.sections.map(s => { const n = all.filter(x => x.sec === s.code).length; return `<button class="chip" data-s="${esc(s.code)}" aria-pressed="${sel === s.code}" title="${esc(s.title)}">§${esc(s.code)} ${esc(s.title.slice(0, 12))}${s.title.length > 12 ? '…' : ''} · ${n}</button>`; }).join('') + '</div>';
    const byW = {}; items.forEach(x => (byW[x.week] ||= []).push(x));
    let html = '', lastM = '';
    for (const w of D.weeks) {
      const list = byW[w.w];
      if (!list && !state.empty) continue;
      if (!list && !rangeOk(w.s) && !rangeOk(w.e)) continue;
      const m = w.s.slice(0, 7);
      if (m !== lastM) { html += `<div class="month">${m.replace('-', ' 年 ')} 月</div>`; lastM = m; }
      html += `<div class="wk ${list ? '' : 'empty'}" id="w-${c.id}-${w.w}"><div class="wk-h"><b>${w.w}</b>　${w.s.slice(5)} – ${w.e.slice(5)}${list ? `　·　${list.length} 条` : '　·　本周暂无收录'}</div>` +
        (list ? list.sort((a, b) => b.date.localeCompare(a.date)).map(card).join('') : '') + '</div>';
    }
    return chips + (html ? `<div class="tl">${html}</div>` : `<div class="none">当前筛选条件下没有条目。</div>`);
  }

  function card(x) {
    const sec = chMap[x.ch].sections.find(s => s.code === x.sec);
    const head = x.cn || x.title;
    return `<article class="it">
      <div class="it-top"><span class="badge b-${x.type}">${esc(x.label)}</span><time>${x.date}</time>
        <span class="venue">${hl(x.venue)}</span>
        ${sec ? `<span class="secno" title="${esc(sec.title)}">§${esc(x.sec)}</span>` : ''}
        ${x.src.map(s => `<span class="src" title="该条目由 ${s} 调研收录">${s}</span>`).join('')}</div>
      <h5>${hl(head)}</h5>${x.cn ? `<p class="orig">${hl(x.title)}</p>` : ''}
      <p class="core">${hl(x.core)}</p>
      ${x.core2 ? `<p class="core2">ChatGPT 补充：${hl(x.core2)}</p>` : ''}
      <details><summary>引用与原文</summary>
        <div class="cite">${esc(x.cite)}</div>
        ${x.note ? `<div style="margin-top:4px;color:var(--muted)">日期口径：${esc(x.note)}</div>` : ''}
        <div class="actions"><button data-copy>复制引用</button>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">打开原文 ↗</a>` : ''}${x.agenda ? `<a href="${esc(x.agenda)}" target="_blank" rel="noopener">会议主页 ↗</a>` : ''}</div>
      </details></article>`;
  }

  function copy(t) {
    navigator.clipboard?.writeText(t).then(() => toast('已复制引用'), () => toast('复制失败'));
  }
  function toast(m) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = m; document.body.append(e); setTimeout(() => e.remove(), 1400); }

  /* ---------- heatmap ---------- */
  function renderHeat() {
    const cols = weeksAsc.length;
    const counts = {}; D.items.filter(match).forEach(x => { const k = x.ch + '|' + x.week; counts[k] = (counts[k] || 0) + 1; });
    const max = Math.max(1, ...Object.values(counts));
    let h = `<div class="heat" style="grid-template-columns:210px repeat(${cols},minmax(6px,1fr))"><div></div>`;
    let lastM = '';
    weeksAsc.forEach(w => { const m = w.s.slice(0, 7); h += `<div class="mh">${m !== lastM && (+m.slice(5)) % 3 === 0 ? m.slice(2) : ''}</div>`; if (m !== lastM) lastM = m; });
    D.chapters.forEach(c => {
      h += `<div class="lab" data-go="${c.id}" title="${esc(c.title)}">${esc(c.code)} ${esc(c.title.replace(/（.*?）/, ''))}</div>`;
      weeksAsc.forEach(w => {
        const n = counts[c.id + '|' + w.w] || 0;
        const bg = n ? `color-mix(in srgb, var(--accent) ${25 + Math.round(75 * n / max)}%, transparent)` : '';
        h += `<div class="cell" style="${bg ? 'background:' + bg : ''}" data-go="${c.id}" data-w="${w.w}" title="${esc(c.code)} · ${w.w}（${w.s}~${w.e}）：${n} 条"></div>`;
      });
    });
    h += '</div>';
    $('#view-heat').innerHTML = `<div class="heat-wrap"><h3 style="margin-top:0">16 章 × 105 周 进展分布</h3>
      <p style="color:var(--muted);font-size:13px;margin-top:0">每格为一章在一个自然周内的收录条数（受上方筛选影响）。点击格子跳转到对应章节与周次。</p>${h}
      <div class="legend">少 <i style="background:var(--soft)"></i><i style="background:color-mix(in srgb,var(--accent) 35%,transparent)"></i><i style="background:color-mix(in srgb,var(--accent) 65%,transparent)"></i><i style="background:var(--accent)"></i> 多</div></div>`;
    $$('#view-heat [data-go]').forEach(e => e.onclick = () => goto(+e.dataset.go, e.dataset.w));
  }

  /* ---------- about ---------- */
  function renderAbout() {
    const tc = D.stats.types;
    $('#view-about').innerHTML = `<div class="prose">
      <h3 style="margin-top:0">这份整合版是怎么来的</h3>
      <p>本站合并了两份独立调研：<b>Gemini 版</b>（五篇十六章五十八节大纲、386 条带中文标题和 APA 引用的期刊论文/综述/会议）与 <b>ChatGPT 版</b>（按李新旺《生理心理学》15 章逐周检索 PubMed、Crossref 与 SfN、SPR 等会议官方议程，正式收录 372 条，附教材页码）。</p>
      <table><tr><th>项目</th><th>数量</th></tr>
        <tr><td>Gemini 原始条目</td><td>${D.stats.gem}</td></tr>
        <tr><td>ChatGPT 原始条目</td><td>${D.stats.gpt}</td></tr>
        <tr><td>按 DOI / PMID / 标题判定的重复</td><td>${D.stats.dup}</td></tr>
        <tr><td>整合后条目</td><td><b>${D.stats.total}</b>（期刊论文 ${tc['期刊论文']}，综述/荟萃 ${tc['综述/荟萃']}，会议 ${tc['会议']}）</td></tr></table>
      <h3>取长补短的规则</h3>
      <ul>
        <li><b>大纲</b>：采用 Gemini 的 5 篇 16 章 58 节骨架（含知识点、核心科学问题、先驱人物、多教材对照），并在 1–15 章补入 ChatGPT 版的教材页码与关键词。第 16 章（神经内分泌、脑-肠-免疫轴与应激）为跨教材拓展章，只有 Gemini 的条目。</li>
        <li><b>进展条目</b>：两边的条目全部收入，重复的合并为一条，同时标注两个来源。Gemini 的观点写得更完整，所以优先作为正文；ChatGPT 的要点放在下面作为“补充”。</li>
        <li><b>会议</b>：ChatGPT 版检索了 SfN、SPR、IEEE EMBC 等会议的官方议程和摘要册，会议覆盖更全；这部分条目会附“日期口径”，并在有会议主页时给出链接。</li>
        <li><b>小节归属</b>：ChatGPT 的条目原本只标到章，整合时按文字相似度自动归到最接近的小节，仅供参考。</li>
        <li><b>周次</b>：统一使用 ISO 自然周（周一到周日），范围是 ${D.weeks.at(-1).w}（${D.weeks.at(-1).s}）到 ${D.weeks[0].w}（${D.weeks[0].e}），共 105 周。没有收录的周默认隐藏，可以用“显示无进展的空周”打开。</li>
        <li><b>核心观点</b>：每条不超过 200 字。</li>
      </ul>
      <h3>使用提示</h3>
      <ul><li>每章点开后有两个页签：“近两年周度进展”和“章节大纲与知识点”。按小节筛选的按钮在进展时间线的上方。</li>
        <li>可以用链接直接打开某一章，例如 <code>#ch-13</code>。</li>
        <li>引用和日期都来自两份 AI 调研，整合时没有逐条联网核对。正式引用前请点“打开原文”自行确认。</li></ul>
      <h3>会议资料来源（ChatGPT 版）</h3>
      <ul>${D.confSources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>（${esc(s.dates.join(' – '))}）：${esc(s.scope)}</li>`).join('')}</ul>
    </div>`;
  }

  /* ---------- mind map ---------- */
  const MCOL = ['#4f46e5', '#0891b2', '#db2777', '#ea580c', '#16a34a'];
  const LEAF_N = 12;
  const opened = new Set(['root', ...D.modules.map(m => m.id)]);
  let zoom = 1;
  const short = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;
  function nd(k, cls, inner, n, hasKids) {
    const pm = hasKids ? `<span class="pm">${opened.has(k) ? '−' : '+'}</span>` : '';
    return `<button class="nd ${cls}" data-k="${esc(k)}">${inner}${n != null ? `<span class="cnt">${n}</span>` : ''}${pm}</button>`;
  }
  function renderMind() {
    const items = D.items.filter(match);
    const bySec = {}, byCh = {}, byMod = {};
    items.forEach(x => { (bySec[x.ch + '|' + x.sec] ||= []).push(x); byCh[x.ch] = (byCh[x.ch] || 0) + 1; });
    D.modules.forEach(m => byMod[m.id] = m.chapters.reduce((a, c) => a + (byCh[c] || 0), 0));
    const leafs = (key, list) => {
      const all = opened.has('m' + key), show = all ? list : list.slice(0, LEAF_N);
      return show.map(x => `<li>${nd('i' + x.id + '|' + x.ch, 'it', `<span class="dot dot-${x.type}"></span><span class="d">${x.date}</span><span>${hl(short(x.cn || x.title, 44))}</span><span class="tg">${esc(short(x.venue, 22))}</span>`)}</li>`).join('') +
        (list.length > LEAF_N ? `<li>${nd('m' + key, 'more', all ? '收起，只看最新 ' + LEAF_N + ' 条' : `展开其余 ${list.length - LEAF_N} 条…`)}</li>` : '');
    };
    const html = `<ul><li>${nd('root', 'root', '生理心理学', items.length, true)}${opened.has('root') ? `<ul>${D.modules.map((m, mi) => `
      <li style="--bc:${MCOL[mi]}">${nd(m.id, 'mod', `${esc(m.code)}　${esc(m.title)}`, byMod[m.id], true)}${opened.has(m.id) ? `<ul>${m.chapters.map(id => {
        const c = chMap[id], ck = 'c' + id;
        return `<li>${nd(ck, 'ch', `${esc(c.code)}　${esc(c.title.replace(/（.*?）/, ''))}`, byCh[id] || 0, true)}${opened.has(ck) ? `<ul>${c.sections.map(s => {
          const sk = 's' + id + '|' + s.code, list = (bySec[id + '|' + s.code] || []);
          return `<li>${nd(sk, 'sec', `§${esc(s.code)}　${esc(s.title)}`, list.length, list.length > 0)}${opened.has(sk) && list.length ? `<ul>${leafs(sk, list)}</ul>` : ''}</li>`;
        }).join('')}</ul>` : ''}</li>`;
      }).join('')}</ul>` : ''}</li>`).join('')}</ul>` : ''}</li></ul>`;
    const v = $('#view-mind');
    if (!v.firstChild) {
      v.innerHTML = `<div class="mm-bar">
        <button data-a="chap">展开到章</button><button data-a="sec">展开到小节</button><button data-a="fold">只看五篇</button>
        <span style="width:10px"></span><button data-a="zo">－</button><span id="zv">100%</span><button data-a="zi">＋</button><button data-a="z1">适应宽度</button>
        <span class="mm-legend" style="margin-left:auto"><span><i class="dot-期刊论文"></i>期刊论文</span><span><i class="dot-综述/荟萃"></i>综述 / 荟萃</span><span><i class="dot-会议"></i>会议</span><span>点击节点展开 · 点击条目看详情 · 拖动画布平移 · Ctrl+滚轮缩放</span></span></div>
        <div class="mm-wrap" id="mmw"><div class="mm" id="mm"></div></div>`;
      $$('.mm-bar [data-a]', v).forEach(b => b.onclick = () => mmAction(b.dataset.a));
      $('#mm').addEventListener('click', mmClick);
      pan($('#mmw'));
      $('#mmw').addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.1 : 0.9)); } }, { passive: false });
    }
    $('#mm').innerHTML = html;
  }
  function setZoom(z) { zoom = Math.min(2, Math.max(0.3, z)); $('#mm').style.zoom = zoom; $('#zv').textContent = Math.round(zoom * 100) + '%'; }
  function mmAction(a) {
    if (a === 'zo') return setZoom(zoom - 0.1);
    if (a === 'zi') return setZoom(zoom + 0.1);
    if (a === 'z1') { const w = $('#mmw'); setZoom(1); return setZoom(Math.min(1, (w.clientWidth - 20) / $('#mm').scrollWidth)); }
    opened.clear(); opened.add('root'); D.modules.forEach(m => opened.add(m.id));
    if (a === 'chap' || a === 'sec') D.chapters.forEach(c => opened.add('c' + c.id));
    if (a === 'sec') D.chapters.forEach(c => c.sections.forEach(s => opened.add('s' + c.id + '|' + s.code)));
    renderMind();
  }
  function mmClick(e) {
    const b = e.target.closest('.nd'); if (!b || moved) return;
    const k = b.dataset.k;
    if (k[0] === 'i') return openItem(k.slice(1));
    if (opened.has(k)) opened.delete(k); else opened.add(k);
    renderMind();
    const nb = $(`#mm [data-k="${CSS.escape(k)}"]`);
    if (nb) { const kids = nb.parentElement.querySelector(':scope>ul'); if (kids) kids.scrollIntoView({ block: 'nearest', inline: 'nearest' }); nb.scrollIntoView({ block: 'nearest', inline: 'nearest' }); nb.focus({ preventScroll: true }); }
  }
  function openItem(key) {
    const cut = key.lastIndexOf('|'), id = key.slice(0, cut), ch = +key.slice(cut + 1);
    const x = D.items.find(i => i.id === id && i.ch === ch); if (!x) return;
    const c = chMap[x.ch], s = c.sections.find(s => s.code === x.sec), m = D.modules.find(m => m.chapters.includes(x.ch));
    $('#drawer-body').innerHTML = `<div class="path">${esc(m.code)} › ${esc(c.code)} ${esc(c.title)} › §${esc(x.sec)} ${esc(s ? s.title : '')}<br>${x.week}（发表 ${x.date}）</div>` + card(x).replace('<details>', '<details open>') +
      `<p style="font-size:13px"><a href="#ch-${x.ch}" id="go-ch">在“大纲 · 章节进展”中查看这一周 →</a></p>`;
    $('#drawer').hidden = false;
    $('#drawer [data-copy]').onclick = () => copy($('#drawer .cite').textContent);
    $('#go-ch').onclick = ev => { ev.preventDefault(); $('#drawer').hidden = true; goto(x.ch, x.week); };
    $('#drawer-x').focus();
  }
  $('#drawer-x').onclick = () => { $('#drawer').hidden = true; };
  $('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer') $('#drawer').hidden = true; });
  addEventListener('keydown', e => { if (e.key === 'Escape') $('#drawer').hidden = true; });
  let moved = false;
  function pan(w) {
    let sx, sy, sl, stp, down = false;
    w.addEventListener('pointerdown', e => { if (e.button) return; down = true; moved = false; sx = e.clientX; sy = e.clientY; sl = w.scrollLeft; stp = w.scrollTop; });
    addEventListener('pointermove', e => {
      if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true; w.classList.add('drag'); w.scrollLeft = sl - dx; w.scrollTop = stp - dy;
    });
    addEventListener('pointerup', () => { down = false; w.classList.toggle('drag', false); setTimeout(() => { moved = false; }, 0); });
  }

  /* ---------- navigation ---------- */
  function goto(id, week) {
    setView('outline');
    const d = $('#ch-' + id); if (!d) return;
    state.tab[id] = 'prog';
    if (!d.open) d.open = true; else fillChapter(id);
    requestAnimationFrame(() => {
      const t = week && $(`#w-${id}-${week}`);
      (t || d).scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (t) { t.style.outline = '2px solid var(--accent)'; t.style.borderRadius = '8px'; setTimeout(() => t.style.outline = '', 1800); }
    });
    history.replaceState(null, '', '#ch-' + id);
  }
  function setView(v) {
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v));
    ['mind', 'outline', 'heat', 'about'].forEach(k => $('#view-' + k).hidden = k !== v);
    $('#toolbar').hidden = v === 'about';
    document.body.classList.toggle('mind-mode', v === 'mind');
    $('#empty').parentElement.hidden = v !== 'outline';
    if (v === 'heat') renderHeat();
    if (v === 'mind') renderMind();
  }

  /* ---------- controls ---------- */
  $('#type-chips').innerHTML = TYPES.map(t => `<button class="chip" aria-pressed="true" data-type="${t}">${t} · ${D.stats.types[t]}</button>`).join('');
  $$('#type-chips .chip').forEach(b => b.onclick = () => {
    const t = b.dataset.type; state.types.has(t) ? state.types.delete(t) : state.types.add(t);
    b.setAttribute('aria-pressed', state.types.has(t)); refresh();
  });
  let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { state.q = e.target.value; refresh(true); }, 180); });
  $('#range').onchange = e => { state.range = e.target.value; refresh(); };
  $('#src').onchange = e => { state.src = e.target.value; refresh(); };
  $('#empty').onchange = e => { state.empty = e.target.checked; refresh(); };
  $$('.tabs button').forEach(b => b.onclick = () => setView(b.dataset.view));
  $('#collapse-all').onclick = () => $$('details.ch').forEach(d => d.open = false);
  $('#toc').addEventListener('click', e => { const a = e.target.closest('a[data-ch]'); if (a) { e.preventDefault(); goto(+a.dataset.ch); } });
  const top = $('#top'); top.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  addEventListener('scroll', () => top.classList.toggle('show', scrollY > 600), { passive: true });

  function refresh(openMatches) {
    updateCounts();
    $$('details.ch').forEach(d => {
      const id = +d.dataset.ch;
      if (openMatches && state.q.trim()) d.open = itemsOf(id).length > 0;
      if (d.open) fillChapter(id);
    });
    if (!$('#view-heat').hidden) renderHeat();
    if (openMatches && state.q.trim()) {
      D.items.filter(match).forEach(x => { opened.add('c' + x.ch); opened.add('s' + x.ch + '|' + x.sec); opened.add(D.modules.find(m => m.chapters.includes(x.ch)).id); });
    }
    if (!$('#view-mind').hidden) renderMind();
  }

  /* active TOC highlight */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { $$('#toc a').forEach(a => a.classList.toggle('on', a.dataset.ch === e.target.dataset.ch)); }
  }), { rootMargin: '-80px 0px -70% 0px' });

  renderToc(); renderOutline(); renderAbout();
  $$('details.ch').forEach(d => io.observe(d));
  const m = location.hash.match(/^#ch-(\d+)/);
  if (m) goto(+m[1]); else { $('#ch-1').open = true; setView('mind'); }
})();
