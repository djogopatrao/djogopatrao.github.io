/* Painel dos lançamentos brasileiros para MSX.
 * Lê o acervo (../dados/catalogo.json, ao lado do index.html do acervo), aplica a classificação de
 * classificacao.js e desenha números, gráficos (d3) e a tabela.
 */
(function () {
  'use strict';

  const CATS = ['novo', 'adaptação/patch', 'port/remake', 'restauração', 'tradução'];
  const TIPOS = ['jogo', 'aplicativo/utilitário', 'demo'];
  const SECOES = ['catalogo', 'modificacoes', 'novas_versoes'];
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const DIA = 864e5;
  const CAMINHO_PADRAO = '../dados/catalogo.json';

  // Cores: o total usa s0; as categorias, s1–s5; os tipos, s6 e s7 (demo em cinza).
  const corCat = (c) => `var(--s${1 + CATS.indexOf(c)})`;
  const corTipo = (t) => (t === 'demo' ? 'var(--demo)' : `var(--s${6 + TIPOS.indexOf(t)})`);

  const loc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['R$', ''] });
  const fInt = loc.format(',d');
  const fDec = loc.format(',.1f');

  const estado = {
    rows: [],          // lançamentos classificados
    ano: null,
    fim: null,         // data (ms UTC) do post mais recente do catálogo
    semanas: 52,
    filtros: { categorias: new Set(CATS), tipos: new Set(TIPOS) },
    busca: '',
    ordem: { col: 'data', dir: 1 },
  };

  // ---------- datas ----------
  function diaUTC(s) { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); }
  function semanaISO(ms) {
    const t = new Date(ms); const dow = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dow);
    const y0 = Date.UTC(t.getUTCFullYear(), 0, 1);
    return { ano: t.getUTCFullYear(), semana: Math.ceil(((t - y0) / DIA + 1) / 7) };
  }
  function inicioSemana(ano, w) {
    const jan4 = Date.UTC(ano, 0, 4); const dow = new Date(jan4).getUTCDay() || 7;
    return jan4 - (dow - 1) * DIA + (w - 1) * 7 * DIA;
  }
  const fDia = (ms) => { const d = new Date(ms); return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()]; };

  // ---------- dados ----------
  function classifica(fichas) {
    const C = window.CLASSIFICACAO || {};
    const sets = {
      'tradução': new Set(C.traducao || []), 'port/remake': new Set(C.port || []),
      'restauração': new Set(C.restauracao || []), 'adaptação/patch': new Set(C.adaptacao || []),
      novo: new Set(C.novo || []),
    };
    const juntar = C.juntar || {};
    if (!Array.isArray(fichas) || !fichas.length || !fichas[0].facetas) {
      throw new Error('Este não parece o acervo/dados/catalogo.json (falta o campo "facetas").');
    }
    const datas = fichas.map((x) => x.publicado_em).filter(Boolean).sort();
    const fim = diaUTC(datas[datas.length - 1]);
    const ano = new Date(fim).getUTCFullYear();
    const semClass = [];
    const rows = [];
    fichas.forEach((x) => {
      if (!x.facetas || x.facetas.autor !== 'brasileiro') return;
      if (!SECOES.includes(x.secao) || !x.publicado_em) return;
      if (Object.prototype.hasOwnProperty.call(juntar, x.titulo)) return;
      const ms = diaUTC(x.publicado_em);
      if (new Date(ms).getUTCFullYear() !== ano) return;
      let categoria;
      if (x.secao === 'catalogo' || sets.novo.has(x.titulo)) categoria = 'novo';
      else categoria = ['tradução', 'port/remake', 'restauração', 'adaptação/patch'].find((c) => sets[c].has(x.titulo));
      if (!categoria) { categoria = 'adaptação/patch'; semClass.push(x.titulo); }
      const t0 = String(x.tipo || '').split(' ')[0];
      const tipo = t0 === 'jogo' ? 'jogo' : t0 === 'demo' ? 'demo' : 'aplicativo/utilitário';
      const link = (x.links || []).find((l) => /^https?:\/\//.test(l)) || '';
      rows.push({
        ms, data: x.publicado_em.slice(0, 10), mes: new Date(ms).getUTCMonth() + 1,
        semana: semanaISO(ms).ano === ano ? semanaISO(ms).semana : 1,
        titulo: x.titulo, autor: x.autor || '', categoria, tipo,
        obra_original: x.obra_original || '', link,
      });
    });
    rows.sort((a, b) => a.ms - b.ms || a.titulo.localeCompare(b.titulo));
    const sf = semanaISO(fim);
    return { rows, ano, fim, semanas: sf.ano === ano ? sf.semana : 52, semClass };
  }

  function filtradas() {
    const f = estado.filtros;
    return estado.rows.filter((r) => f.categorias.has(r.categoria) && f.tipos.has(r.tipo));
  }

  function resumo(rows) {
    const total = rows.length, N = estado.semanas, metade = Math.ceil(N / 2);
    const conta = (fn) => rows.filter(fn).length;
    const novo = conta((r) => r.categoria === 'novo');
    const h1 = conta((r) => r.semana <= metade);
    const com = new Set(rows.map((r) => r.semana));
    let zero = 0; for (let w = 1; w <= N; w++) if (!com.has(w)) zero++;
    return {
      total, novo, derivados: total - novo,
      jogos: conta((r) => r.tipo === 'jogo'), apps: conta((r) => r.tipo === 'aplicativo/utilitário'),
      media_semana: total / N, semanas_zero: zero, semanas: N,
      metade, h1, h2: total - h1, media_h1: h1 / metade, media_h2: (total - h1) / (N - metade),
      pct_novo: total ? novo / total * 100 : 0, pct_h2: total ? (total - h1) / total * 100 : 0,
    };
  }

  // ---------- utilidades de desenho ----------
  const tip = document.getElementById('tip');
  function mostraTip(ev, nos) {
    tip.replaceChildren(...nos); tip.style.opacity = 1;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY - h / 2;
    if (x + w > window.innerWidth - 8) x = ev.clientX - 14 - w;
    y = Math.max(8, Math.min(y, window.innerHeight - h - 8));
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = y + 'px';
  }
  function escondeTip() { tip.style.opacity = 0; }
  function linhaTip(rotulo, valor, cor) {
    const r = document.createElement('div'); r.className = 'tr';
    const a = document.createElement('span');
    if (cor) { const s = document.createElement('span'); s.className = 'sw'; s.style.background = cor; a.appendChild(s); }
    a.appendChild(document.createTextNode(rotulo));
    const b = document.createElement('span'); b.textContent = valor;
    r.append(a, b); return r;
  }
  function textoTip(t, cls) { const d = document.createElement('div'); d.className = cls || ''; d.textContent = t; return d; }
  function mede(svg, textos) {
    const g = svg.append('g').attr('opacity', 0); let m = 0;
    textos.forEach((s) => { m = Math.max(m, g.append('text').text(s).node().getComputedTextLength()); });
    g.remove(); return m;
  }
  function topoArredondado(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h));
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  function direitaArredondada(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, h / 2, w));
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  }
  function vazio(el) {
    const p = document.createElement('p'); p.className = 'vazio'; p.textContent = 'Nenhum título com os filtros marcados.';
    el.replaceChildren(p);
  }
  function novoSvg(el, H, rotulo) {
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', rotulo);
    return { svg, W };
  }
  function eixoY(svg, y, ticks, l, W, r) {
    svg.append('g').attr('class', 'grid').selectAll('line').data(ticks).join('line')
      .attr('x1', l).attr('x2', W - r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    svg.append('g').selectAll('text').data(ticks).join('text')
      .attr('x', l - 8).attr('y', (d) => y(d)).attr('dy', '0.32em').attr('text-anchor', 'end').text((d) => fInt(d));
    svg.append('line').attr('class', 'eixo').attr('x1', l).attr('x2', W - r).attr('y1', y(0)).attr('y2', y(0));
  }

  // ---------- gráficos ----------
  function graficoMes(el, rows) {
    if (!rows.length) return vazio(el);
    const ultimoMes = new Date(estado.fim).getUTCMonth() + 1;
    const dados = d3.range(1, ultimoMes + 1).map((m) => {
      const doMes = rows.filter((r) => r.mes === m);
      const o = { mes: m, total: doMes.length };
      CATS.forEach((c) => { o[c] = doMes.filter((r) => r.categoria === c).length; });
      return o;
    });
    const H = 300;
    const { svg, W } = novoSvg(el, H, 'Colunas empilhadas com os lançamentos de cada mês, por categoria');
    const y0 = d3.scaleLinear().domain([0, d3.max(dados, (d) => d.total) || 1]).nice();
    const ticks = y0.ticks(4);
    const m = { t: 22, r: 4, b: 26, l: Math.ceil(mede(svg, ticks.map(String))) + 10 };
    const x = d3.scaleBand().domain(dados.map((d) => d.mes)).range([m.l, W - m.r]).paddingInner(0.28).paddingOuter(0.12);
    const y = y0.range([H - m.b, m.t]);
    eixoY(svg, y, ticks, m.l, W, m.r);
    svg.append('g').selectAll('text').data(dados).join('text')
      .attr('x', (d) => x(d.mes) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').text((d) => MESES[d.mes - 1]);
    const g = svg.append('g');
    dados.forEach((d) => {
      let acc = 0;
      const segs = CATS.map((c) => ({ c, v: d[c] })).filter((s) => s.v > 0);
      segs.forEach((s, i) => {
        const topo = i === segs.length - 1;
        const yb = y(acc), yt = y(acc + s.v);
        const h = Math.max(1, yb - yt - (topo ? 0 : 2)), yy = topo ? yt : yt + 2;
        g.append('path').attr('class', 'marca').style('fill', corCat(s.c))
          .attr('d', topo ? topoArredondado(x(d.mes), yy, x.bandwidth(), h, 4) : `M${x(d.mes)},${yy}h${x.bandwidth()}v${h}h${-x.bandwidth()}Z`);
        acc += s.v;
      });
      svg.append('text').attr('class', 'val').attr('x', x(d.mes) + x.bandwidth() / 2).attr('y', y(d.total) - 6)
        .attr('text-anchor', 'middle').text(d.total);
    });
    svg.append('g').selectAll('rect').data(dados).join('rect')
      .attr('x', (d) => x(d.mes) - x.step() * x.paddingInner() / 2).attr('width', x.step())
      .attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointerenter pointermove pointerdown', (ev, d) => {
        const nos = [textoTip(MESES_LONGOS[d.mes - 1] + ' · ' + d.total + (d.total === 1 ? ' lançamento' : ' lançamentos'), 'tt')];
        CATS.slice().reverse().forEach((c) => { if (d[c]) nos.push(linhaTip(c, d[c], corCat(c))); });
        if (!d.total) nos.push(textoTip('nenhum lançamento', 'tm'));
        mostraTip(ev, nos);
      })
      .on('pointerleave', escondeTip);
  }

  function graficoSemana(el, rows) {
    if (!rows.length) return vazio(el);
    const N = estado.semanas, ano = estado.ano;
    const porSemana = d3.group(rows, (r) => r.semana);
    const dados = d3.range(1, N + 1).map((w) => ({ w, n: (porSemana.get(w) || []).length, titulos: porSemana.get(w) || [] }));
    const res = resumo(rows);
    const H = 230;
    const { svg, W } = novoSvg(el, H, 'Colunas com os lançamentos de cada semana, com a média de cada metade do período');
    const y0 = d3.scaleLinear().domain([0, d3.max(dados, (d) => d.n) || 1]).nice();
    const ticks = y0.ticks(3).filter(Number.isInteger);
    const m = { t: 22, r: 4, b: 26, l: Math.ceil(mede(svg, ticks.map(String))) + 10 };
    const x = d3.scaleBand().domain(dados.map((d) => d.w)).range([m.l, W - m.r]).paddingInner(0.2);
    const y = y0.range([H - m.b, m.t]);
    eixoY(svg, y, ticks, m.l, W, m.r);
    const passo = W < 520 ? 2 : 1;
    const ultimoMes = new Date(estado.fim).getUTCMonth();
    const meses = d3.range(0, ultimoMes + 1).filter((i) => i % passo === 0)
      .map((i) => ({ i, w: semanaISO(Date.UTC(ano, i, 1)) })).filter((d) => d.w.ano === ano && d.w.semana <= N);
    svg.append('g').selectAll('text').data(meses).join('text').attr('x', (d) => x(d.w.semana)).attr('y', H - 8).text((d) => MESES[d.i]);
    const bw = x.bandwidth();
    svg.append('g').selectAll('path').data(dados.filter((d) => d.n > 0)).join('path').attr('class', 'marca')
      .style('fill', 'var(--s0)').attr('d', (d) => topoArredondado(x(d.w), y(d.n), bw, y(0) - y(d.n), Math.min(3, bw / 2)));
    [
      { a: 1, b: res.metade, v: res.media_h1, t: `média sem. 1–${res.metade}: ${fDec(res.media_h1)}` },
      { a: res.metade + 1, b: N, v: res.media_h2, t: `média sem. ${res.metade + 1}–${N}: ${fDec(res.media_h2)}` },
    ].forEach((h) => {
      if (h.a > h.b) return;
      svg.append('line').attr('class', 'ref').attr('x1', x(h.a)).attr('x2', x(h.b) + bw).attr('y1', y(h.v)).attr('y2', y(h.v));
      svg.append('text').attr('class', 'val halo').attr('x', x(h.a) + 2).attr('y', y(h.v) - 6).text(h.t);
    });
    svg.append('g').selectAll('rect').data(dados).join('rect')
      .attr('x', (d) => x(d.w) - x.step() * 0.1).attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b)
      .attr('fill', 'transparent')
      .on('pointerenter pointermove pointerdown', (ev, d) => {
        const ini = inicioSemana(ano, d.w);
        const nos = [textoTip(`Semana ${d.w} · ${fDia(ini)} – ${fDia(ini + 6 * DIA)}`, 'tt'),
          textoTip(d.n + (d.n === 1 ? ' lançamento' : ' lançamentos'), 'tm')];
        d.titulos.forEach((r) => nos.push(linhaTip(r.titulo, '', corCat(r.categoria))));
        mostraTip(ev, nos);
      })
      .on('pointerleave', escondeTip);
  }

  function graficoAcumulado(el, rows) {
    if (!rows.length) return vazio(el);
    const ini = Date.UTC(estado.ano, 0, 1), fim = estado.fim;
    const series = CATS.filter((c) => estado.filtros.categorias.has(c)).map((c) => {
      const ds = rows.filter((r) => r.categoria === c).map((r) => r.ms).sort((a, b) => a - b);
      const pts = [{ t: ini, v: 0 }]; ds.forEach((d, i) => pts.push({ t: d, v: i + 1 })); pts.push({ t: fim, v: ds.length });
      return { c, pts, ds, total: ds.length };
    });
    const H = 300;
    const { svg, W } = novoSvg(el, H, 'Linhas com o total acumulado de lançamentos de cada categoria ao longo do ano');
    const y0 = d3.scaleLinear().domain([0, d3.max(series, (s) => s.total) || 1]).nice();
    const ticks = y0.ticks(4).filter(Number.isInteger);
    const m = { t: 10, r: Math.ceil(mede(svg, series.map((s) => s.total + ' ' + s.c))) + 14, b: 26, l: Math.ceil(mede(svg, ticks.map(String))) + 10 };
    const x = d3.scaleUtc().domain([ini, fim]).range([m.l, W - m.r]);
    const y = y0.range([H - m.b, m.t]);
    eixoY(svg, y, ticks, m.l, W, m.r);
    const passo = (W - m.l - m.r) < 320 ? 3 : 2;
    const mt = d3.range(0, new Date(fim).getUTCMonth() + 1, passo).map((i) => Date.UTC(estado.ano, i, 1));
    svg.append('g').selectAll('text').data(mt).join('text').attr('x', (d) => x(d)).attr('y', H - 8).attr('text-anchor', 'middle')
      .text((d) => MESES[new Date(d).getUTCMonth()]);
    const linha = d3.line().x((p) => x(p.t)).y((p) => y(p.v)).curve(d3.curveStepAfter);
    const gl = svg.append('g');
    series.forEach((s) => {
      gl.append('path').attr('class', 'marca').attr('data-c', s.c).attr('d', linha(s.pts)).attr('fill', 'none')
        .style('stroke', corCat(s.c)).attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    });
    const labs = series.map((s) => ({ s, y: y(s.total) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 15) labs[i].y = labs[i - 1].y + 15;
    const sobra = labs.length ? labs[labs.length - 1].y - (H - m.b) : 0;
    if (sobra > 0) labs.forEach((l) => { l.y -= sobra; });
    labs.forEach((l) => {
      const t = svg.append('text').attr('x', W - m.r + 9).attr('y', l.y).attr('dy', '0.32em')
        .style('cursor', 'default')
        .on('pointerenter', () => { svg.classed('foco', true); gl.selectAll('.marca').classed('ativo', function () { return this.dataset.c === l.s.c; }); })
        .on('pointerleave', () => { svg.classed('foco', false); });
      t.append('tspan').attr('class', 'forte').text(l.s.total + ' ');
      t.append('tspan').text(l.s.c);
      svg.append('circle').attr('cx', W - m.r).attr('cy', y(l.s.total)).attr('r', 3).style('fill', corCat(l.s.c));
    });
    const regua = svg.append('line').attr('class', 'regua').attr('y1', m.t).attr('y2', H - m.b).attr('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.r - m.l)).attr('height', H - m.t - m.b)
      .attr('fill', 'transparent')
      .on('pointerenter pointermove pointerdown', (ev) => {
        const [px] = d3.pointer(ev);
        const dia = d3.utcDay.floor(x.invert(px)).getTime();
        regua.attr('x1', x(dia)).attr('x2', x(dia)).attr('opacity', 1);
        const nos = [textoTip('Até ' + fDia(dia), 'tt')];
        series.map((s) => ({ s, n: s.ds.filter((d) => d <= dia).length })).sort((a, b) => b.n - a.n)
          .forEach((o) => nos.push(linhaTip(o.s.c, o.n, corCat(o.s.c))));
        mostraTip(ev, nos);
      })
      .on('pointerleave', () => { escondeTip(); regua.attr('opacity', 0); });
  }

  function graficoCatTipo(el, rows) {
    if (!rows.length) return vazio(el);
    const dados = CATS.map((c) => {
      const dc = rows.filter((r) => r.categoria === c);
      const o = { categoria: c, total: dc.length };
      TIPOS.forEach((t) => { o[t] = dc.filter((r) => r.tipo === t).length; });
      return o;
    }).filter((d) => d.total > 0);
    const bh = 26, gy = 12;
    const H = 8 + dados.length * bh + (dados.length - 1) * gy;
    const { svg, W } = novoSvg(el, H, 'Barras horizontais com quantos jogos, aplicativos e demos há em cada categoria');
    const l = Math.ceil(mede(svg, dados.map((d) => d.categoria))) + 14;
    const r = Math.ceil(mede(svg, dados.map((d) => String(d.total)))) + 12;
    const x = d3.scaleLinear().domain([0, d3.max(dados, (d) => d.total) || 1]).range([l, W - r]);
    dados.forEach((d, i) => {
      const yy = 4 + i * (bh + gy);
      svg.append('text').attr('x', l - 12).attr('y', yy + bh / 2).attr('dy', '0.32em').attr('text-anchor', 'end').text(d.categoria);
      svg.append('rect').attr('x', l - 7).attr('y', yy + 4).attr('width', 3).attr('height', bh - 8).attr('rx', 1.5).style('fill', corCat(d.categoria));
      const segs = TIPOS.map((t) => ({ t, v: d[t] })).filter((s) => s.v > 0);
      let acc = 0;
      segs.forEach((s, j) => {
        const ult = j === segs.length - 1;
        const x0 = x(acc), x1 = x(acc + s.v), w = Math.max(1, x1 - x0 - (ult ? 0 : 2));
        svg.append('path').attr('class', 'marca').style('fill', corTipo(s.t))
          .attr('d', ult ? direitaArredondada(x0, yy, w, bh, 4) : `M${x0},${yy}h${w}v${bh}h${-w}Z`);
        if (w > 24 && s.t !== 'demo') svg.append('text').attr('class', 'dentro').attr('x', x0 + 8).attr('y', yy + bh / 2).attr('dy', '0.32em').text(s.v);
        svg.append('rect').attr('x', x0).attr('y', yy - gy / 2).attr('width', Math.max(4, x1 - x0)).attr('height', bh + gy).attr('fill', 'transparent')
          .on('pointerenter pointermove pointerdown', (ev) => mostraTip(ev, [textoTip(d.categoria, 'tt'), linhaTip(s.t, s.v, corTipo(s.t)), linhaTip('total da categoria', d.total)]))
          .on('pointerleave', escondeTip);
        acc += s.v;
      });
      svg.append('text').attr('class', 'forte').attr('x', x(d.total) + 8).attr('y', yy + bh / 2).attr('dy', '0.32em').text(d.total);
    });
  }

  // ---------- tabela ----------
  function linhasTabela() {
    const q = estado.busca.trim().toLocaleLowerCase('pt-BR');
    let rows = filtradas();
    if (q) rows = rows.filter((r) => [r.titulo, r.autor, r.obra_original].some((s) => s.toLocaleLowerCase('pt-BR').includes(q)));
    const { col, dir } = estado.ordem;
    const chave = col === 'data' ? (r) => r.ms : (r) => r[col].toLocaleLowerCase('pt-BR');
    return rows.slice().sort((a, b) => {
      const ka = chave(a), kb = chave(b);
      return (ka < kb ? -1 : ka > kb ? 1 : 0) * dir || a.ms - b.ms;
    });
  }
  function desenhaTabela() {
    const rows = linhasTabela();
    document.getElementById('contagem').textContent = rows.length + (rows.length === 1 ? ' título' : ' títulos');
    const tb = document.getElementById('tabela');
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      const td = (t, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = t; return c; };
      const d = new Date(r.ms);
      const tTit = document.createElement('td');
      if (r.link) { const a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = r.titulo; tTit.appendChild(a); }
      else tTit.textContent = r.titulo;
      const tCat = document.createElement('td'); tCat.className = 'cat';
      const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = corCat(r.categoria);
      tCat.append(sw, document.createTextNode(r.categoria));
      tr.append(td(String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0'), 'data'),
        tTit, td(r.autor), tCat, td(r.tipo), td(r.obra_original));
      return tr;
    }));
    document.querySelectorAll('th[data-col]').forEach((th) => {
      if (th.dataset.col === estado.ordem.col) th.setAttribute('aria-sort', estado.ordem.dir > 0 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
  }
  function baixaCSV() {
    const cols = ['data', 'titulo', 'autor', 'categoria', 'tipo', 'obra_original', 'link'];
    const esc = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const txt = [cols.join(',')].concat(linhasTabela().map((r) => cols.map((c) => esc(r[c])).join(','))).join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `lancamentos_brasileiros_${estado.ano}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- filtros ----------
  const TODOS = { categorias: CATS, tipos: TIPOS };
  function montaFiltros() {
    document.querySelectorAll('[data-opcoes]').forEach((p) => {
      const param = p.dataset.opcoes;
      const fem = param === 'categorias';
      p.replaceChildren();
      TODOS[param].forEach((v) => {
        const lab = document.createElement('label');
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = v; cb.checked = true;
        cb.addEventListener('change', () => {
          if (cb.checked) estado.filtros[param].add(v); else estado.filtros[param].delete(v);
          atualiza();
        });
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = fem ? corCat(v) : corTipo(v);
        const n = document.createElement('span'); n.className = 'n'; n.dataset.n = v;
        lab.append(cb, sw, document.createTextNode(v), n);
        p.appendChild(lab);
      });
      const acts = document.createElement('div'); acts.className = 'acts';
      [['todas', fem ? 'Marcar todas' : 'Marcar todos'], ['nenhuma', fem ? 'Desmarcar todas' : 'Desmarcar todos']].forEach(([acao, txt]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = txt;
        b.addEventListener('click', () => { estado.filtros[param] = new Set(acao === 'todas' ? TODOS[param] : []); atualiza(); });
        acts.appendChild(b);
      });
      p.appendChild(acts);
    });
    document.querySelectorAll('[data-legenda]').forEach((ul) => {
      const param = ul.dataset.legenda;
      ul.replaceChildren(...TODOS[param].map((v) => {
        const li = document.createElement('li');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = param === 'categorias' ? corCat(v) : corTipo(v);
        li.append(sw, document.createTextNode(v)); return li;
      }));
    });
  }
  function sincronizaFiltros() {
    ['categorias', 'tipos'].forEach((param) => {
      const sel = estado.filtros[param], todos = TODOS[param], fem = param === 'categorias';
      document.querySelectorAll(`[data-opcoes="${param}"] input[type=checkbox]`).forEach((cb) => { cb.checked = sel.has(cb.value); });
      const rot = sel.size === todos.length ? (fem ? 'todas' : 'todos') : sel.size === 0 ? (fem ? 'nenhuma' : 'nenhum')
        : sel.size === 1 ? [...sel][0] : `${sel.size} de ${todos.length}`;
      document.querySelectorAll(`[data-label="${param}"]`).forEach((s) => { s.textContent = rot; });
      // quantos títulos cada opção tem, dentro do outro filtro
      const outro = fem ? estado.filtros.tipos : estado.filtros.categorias;
      document.querySelectorAll(`[data-opcoes="${param}"] [data-n]`).forEach((n) => {
        const v = n.dataset.n;
        n.textContent = estado.rows.filter((r) => (fem ? r.categoria === v && outro.has(r.tipo) : r.tipo === v && outro.has(r.categoria))).length;
      });
    });
    const mudou = estado.filtros.categorias.size !== CATS.length || estado.filtros.tipos.size !== TIPOS.length;
    document.getElementById('limpar').hidden = !mudou;
  }

  // ---------- página ----------
  function escreve(k, v) { document.querySelectorAll(`[data-k="${k}"]`).forEach((el) => { el.textContent = v; }); }
  function desenhaGraficos() {
    const rows = filtradas();
    const ch = (n) => document.querySelector(`[data-chart="${n}"]`);
    graficoMes(ch('mes'), rows);
    graficoSemana(ch('semana'), rows);
    graficoAcumulado(ch('acumulado'), rows);
    graficoCatTipo(ch('cattipo'), rows);
  }
  function atualiza() {
    sincronizaFiltros();
    const r = resumo(filtradas());
    escreve('total', fInt(r.total)); escreve('novo', fInt(r.novo)); escreve('derivados', fInt(r.derivados));
    escreve('jogos', fInt(r.jogos)); escreve('apps', fInt(r.apps)); escreve('media_semana', fDec(r.media_semana));
    escreve('semanas_zero', fInt(r.semanas_zero)); escreve('semanas', fInt(r.semanas));
    desenhaGraficos();
    desenhaTabela();
  }
  function escreveCabecalho(semClass) {
    const r = resumo(estado.rows);
    escreve('ano', estado.ano);
    escreve('periodo', `1º jan – ${fDia(estado.fim)}`);
    const lede = document.getElementById('lede');
    const b = (t) => { const e = document.createElement('b'); e.textContent = t; return e; };
    const tx = (t) => document.createTextNode(t);
    lede.replaceChildren(tx(`Em ${estado.ano} brasileiros lançaram `), b(fInt(r.total)), tx(' programas no grupo, mas só '),
      b(fInt(r.novo)), tx(' ('), b(Math.round(r.pct_novo) + '%'), tx(') são obras novas. '),
      tx(r.pct_h2 > 55 ? 'O ritmo acelerou: ' : 'Na segunda metade do período saíram '), b(Math.round(r.pct_h2) + '%'),
      tx(r.pct_h2 > 55 ? ' saíram na segunda metade do período.' : ' dos lançamentos.'));
    document.getElementById('fonte').textContent = `Fonte: catálogo do grupo de MSX no WhatsApp, posts de 1º de janeiro a ${fDia(estado.fim)} de ${estado.ano}. `
      + 'Os números, os gráficos e a tabela seguem os filtros; esta frase vale sempre para o período inteiro.';
    const av = document.getElementById('aviso');
    av.hidden = !semClass.length;
    if (semClass.length) av.textContent = `${semClass.length} ${semClass.length === 1 ? 'modificação nova ainda não foi classificada' : 'modificações novas ainda não foram classificadas'} e ${semClass.length === 1 ? 'conta' : 'contam'} como adaptação/patch: ${semClass.join(', ')}. Classifique em classificacao.js.`;
  }
  function carrega(json, origem) {
    const res = classifica(json);
    Object.assign(estado, { rows: res.rows, ano: res.ano, fim: res.fim, semanas: res.semanas });
    estado.filtros = { categorias: new Set(CATS), tipos: new Set(TIPOS) };
    document.getElementById('carregar').hidden = true;
    document.getElementById('conteudo').hidden = false;
    escreveCabecalho(res.semClass);
    if (origem) document.getElementById('fonte').textContent += ` Arquivo: ${origem}.`;
    atualiza();
  }
  function falha(msg) {
    document.getElementById('lede').textContent = msg;
    document.getElementById('carregar').hidden = false;
  }
  function leArquivo(f) {
    if (!f) return;
    f.text().then((t) => carrega(JSON.parse(t), f.name)).catch((e) => falha('Não consegui ler esse arquivo: ' + e.message));
  }

  // ---------- eventos ----------
  montaFiltros();
  document.getElementById('limpar').addEventListener('click', () => { estado.filtros = { categorias: new Set(CATS), tipos: new Set(TIPOS) }; atualiza(); });
  ['arquivo', 'arquivo2'].forEach((id) => document.getElementById(id).addEventListener('change', (e) => leArquivo(e.target.files[0])));
  document.querySelectorAll('.combo').forEach((cb) => cb.addEventListener('toggle', () => {
    if (cb.open) document.querySelectorAll('.combo').forEach((o) => { if (o !== cb) o.open = false; });
  }));
  document.addEventListener('click', (ev) => {
    document.querySelectorAll('.combo[open]').forEach((cb) => { if (!cb.contains(ev.target)) cb.open = false; });
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    document.querySelectorAll('.combo[open]').forEach((cb) => { cb.open = false; cb.querySelector('summary').focus(); });
  });
  document.querySelectorAll('th[data-col] button').forEach((b) => b.addEventListener('click', () => {
    const col = b.parentElement.dataset.col;
    estado.ordem = estado.ordem.col === col ? { col, dir: -estado.ordem.dir } : { col, dir: 1 };
    desenhaTabela();
  }));
  let tBusca;
  document.getElementById('busca').addEventListener('input', (e) => {
    clearTimeout(tBusca); tBusca = setTimeout(() => { estado.busca = e.target.value; desenhaTabela(); }, 120);
  });
  document.getElementById('csv').addEventListener('click', baixaCSV);
  ['dragenter', 'dragover'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); document.body.classList.add('arrastando'); }));
  ['dragleave', 'drop'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); document.body.classList.remove('arrastando'); }));
  document.addEventListener('drop', (e) => leArquivo(e.dataTransfer.files[0]));
  let larguraAnterior = 0, tRes;
  new ResizeObserver((ents) => {
    const w = Math.round(ents[0].contentRect.width);
    if (w === larguraAnterior || !estado.rows.length) { larguraAnterior = w; return; }
    larguraAnterior = w; clearTimeout(tRes); tRes = setTimeout(desenhaGraficos, 100);
  }).observe(document.querySelector('.msx'));
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (estado.rows.length) desenhaGraficos(); });

  fetch(CAMINHO_PADRAO, { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => carrega(j))
    .catch(() => falha('Escolha o arquivo do catálogo para montar o painel.'));
})();
