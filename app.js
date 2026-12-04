
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let SEM = { geral: [], materias: [] };
const CHAVE = 'caderno-nu-v1';
let E = {}; try { E = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (x) { E = {}; }
E.feitos ||= {}; E.estudados ||= {}; E.notas ||= {}; E.anotacoes ||= {}; E.extras ||= [];
const DIAS = ['dom','seg','ter','qua','qui','sex','sáb'];
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
let GRADE = null, gBusca = '', gGrupo = 'Todas';
let artifact = null, sample = null, downloads = null, timer = null, mesAtual = null, rascunho = null;

const materias = () => { const m = {}; SEM.materias.forEach(x => m[x.cod] = x); E.extras.forEach(x => m[x.cod] = x); return Object.values(m); };
const porCod = c => materias().find(m => m.cod === c);
const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
const hojeISO = () => iso(new Date());
const dt = s => { const [a,m,d] = s.split('-').map(Number); return new Date(a, m-1, d, 12); };
const somaDias = (s, n) => { const d = dt(s); d.setDate(d.getDate()+n); return iso(d); };
const rotulo = s => { const d = dt(s); return DIAS[d.getDay()] + ', ' + String(d.getDate()).padStart(2,'0') + '/' + String(d.getMonth()+1).padStart(2,'0'); };
const faltam = s => Math.round((dt(s) - dt(hojeISO())) / 864e5);
const quando = s => { const f = faltam(s); return f === 0 ? 'hoje' : f === 1 ? 'amanhã' : f < 0 ? 'já passou' : 'em ' + f + ' dias'; };
const corTexto = hex => { const n = parseInt(hex.slice(1),16), r=n>>16, g=n>>8&255, b=n&255; return (r*299+g*587+b*114)/1000 > 150 ? '#1d1530' : '#ffffff'; };
const chip = m => `<a class="chip" href="#m-${esc(m.cod)}"><i style="background:${esc(m.cor)}"></i>${esc(m.cod)}</a>`;
const ddmm = s => s.slice(8,10) + '.' + s.slice(5,7);
const sigla = m => (m.nome || m.cod).split(/[\s-]+/).filter(w => w.length > 2 && !/^(dos|das|de|e|da|do)$/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || m.cod.slice(0, 2);
const idEv = (m, e) => (m ? m.cod : 'geral') + '|' + e.d + '|' + e.t;

function eventos() {
  const lista = SEM.geral.map(e => ({...e, m: null}));
  const hoje = hojeISO();
  // Matéria fechada (passei ou reprovei): o que ainda vinha pela frente, como o exame, sai da agenda.
  materias().forEach(m => (m.eventos || []).forEach(e => { if (!(fechada(m) && e.d >= hoje)) lista.push({...e, m}); }));
  return lista.sort((a,b) => (a.d + (a.h||'99')).localeCompare(b.d + (b.h||'99')));
}

/* ---------- salvar ---------- */
function status(t) { $('#status').textContent = t; }
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(E)); status('Salvo neste aparelho.'); }
  catch (x) { status('Este navegador não deixou salvar. Baixe um backup na página Backup.'); }
}

/* ---------- navegação ---------- */
function nav() {
  const h = location.hash.slice(1) || 'inicio';
  const itens = [['inicio','Esta semana'],['calendario','Calendário'],['materias','Matérias'],['grade','Grade horária'],['backup','PDF e backup']];
  $('#nav').innerHTML = itens.map(([k,t]) => `<a href="#${k}"${h === k || (k === 'materias' && h.startsWith('m-')) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
}
function render() {
  nav();
  const h = location.hash.slice(1) || 'inicio';
  const v = $('#vista');
  if (h === 'calendario') v.innerHTML = vCalendario();
  else if (h === 'materias') v.innerHTML = vMaterias();
  else if (h === 'backup') v.innerHTML = vBackup();
  else if (h === 'grade') { v.innerHTML = vGrade(); if (!GRADE) carregarGrade(); }
  else if (h.startsWith('m-') && porCod(h.slice(2))) v.innerHTML = vMateria(porCod(h.slice(2)));
  else v.innerHTML = vInicio();
  window.scrollTo(0, 0);
}

/* ---------- início ---------- */
function linhaEvento(e) {
  const id = idEv(e.m, e), feito = !!E.feitos[id];
  return `<div class="item${feito ? ' feito' : ''}"><input type="checkbox" data-feito="${esc(id)}"${feito ? ' checked' : ''} aria-label="Marcar como feito">
  <div><div class="tt">${e.m ? chip(e.m) + ' ' : ''}${esc(e.t)}<span class="tipo ${esc(e.tipo)}">${esc(e.tipo)}</span></div>
  <div class="sub">${e.m ? esc(e.m.nome) : e.fonte === 'DAC' ? 'Calendário da DAC' : 'Calendário da Unicamp'}${e.h ? ' · ' + esc(e.h) : ''}${e.peso ? ' · vale ' + esc(e.peso) : ''}</div></div></div>`;
}
function vInicio() {
  const hoje = hojeISO(), fim = somaDias(hoje, 6), fim2 = somaDias(hoje, 21);
  const todos = eventos();
  const semana = todos.filter(e => e.d >= hoje && e.d <= fim);
  const depois = todos.filter(e => e.d > fim && e.d <= fim2);
  const dias = {}; semana.forEach(e => (dias[e.d] ||= []).push(e));
  const aval = e => e.m && /Prova|Exame|Teste|Entrega/.test(e.tipo);
  const prox = todos.find(e => e.d >= hoje && aval(e) && !E.feitos[idEv(e.m, e)]);
  const deHoje = todos.filter(e => e.d === hoje);
  const provasDia = {}; todos.filter(e => e.d >= hoje && e.d <= fim2 && e.m && /Prova|Exame|Teste/.test(e.tipo)).forEach(e => (provasDia[e.d] ||= []).push(e));
  const cheio = Object.entries(provasDia).filter(([, l]) => l.length >= 2)[0];
  const max = Math.max(1, ...Array.from({length: 7}, (_, i) => todos.filter(e => e.d === somaDias(hoje, i)).length));
  const barras = Array.from({length: 7}, (_, i) => somaDias(hoje, i)).map((d, i) => {
    const l = todos.filter(e => e.d === d), p = l.some(e => /Prova|Exame|Teste/.test(e.tipo));
    const lado = i < 2 ? ' esq' : i > 4 ? ' dir' : '';
    const lista = l.length ? l.map(e => `<li>${e.m ? `<i style="background:${esc(e.m.cor)}"></i><b>${esc(e.m.cod)}</b> ` : ''}${esc(e.t)}${/Prova|Exame|Teste/.test(e.tipo) ? ' <em>' + esc(e.tipo) + '</em>' : ''}</li>`).join('') : '<li>Nada marcado neste dia.</li>';
    return `<button class="bar${i === 0 ? ' hoje' : ''}" type="button" data-ir="${d}" aria-label="${esc(rotulo(d))}: ${l.length} itens. Ir até o dia">
      <b>${l.length || ''}</b><span class="${p ? 'forte' : l.length ? '' : 'vazio'}" style="height:${l.length ? 14 + (l.length / max) * 80 : 6}%"><span class="balao${lado}" role="tooltip"><strong>${esc(rotulo(d))}</strong><ul>${lista}</ul>${l.length ? '<small>Clique para ir até o dia</small>' : ''}</span></span><small>${i === 0 ? 'hoje' : DIAS[dt(d).getDay()]}</small></button>`;
  }).join('');
  const wProx = prox ? `<a class="w w-prox" href="#m-${esc(prox.m.cod)}" style="--c:${/Prova|Exame|Teste/.test(prox.tipo) ? '#e60012' : esc(prox.m.cor)}"><span class="wt">Próxima avaliação</span><div><div class="grande">${faltam(prox.d) === 0 ? 'Hoje' : faltam(prox.d) === 1 ? 'Amanhã' : faltam(prox.d) + ' dias'}</div><p>${esc(prox.m.cod)} · ${esc(prox.t)}</p></div></a>`
    : `<div class="w w-prox" style="--c:#2a9fb4"><span class="wt">Próxima avaliação</span><div class="grande">Livre</div></div>`;
  const wHoje = `<div class="w w-hoje"><span class="wt">Hoje · ${esc(rotulo(hoje))}</span>${deHoje.length ? `<ul>${deHoje.map(e => `<li><span class="dot" style="--c:${e.m ? esc(e.m.cor) : '#aeaeb2'}"></span><span>${e.h ? '<b class="hora">' + esc(e.h) + '</b> ' : ''}${e.m ? '<b>' + esc(e.m.cod) + '</b> ' : ''}${esc(e.t)}</span></li>`).join('')}</ul>` : '<p class="sub">Nada marcado para hoje.</p>'}</div>`;
  const wCheio = cheio ? `<div class="w w-cheio"><b>${cheio[1].length} provas em ${esc(rotulo(cheio[0]))}</b><span>${cheio[1].map(e => `<span class="chip"><i style="background:${esc(e.m.cor)}"></i>${e.h ? esc(e.h) + ' · ' : ''}${esc(e.m.cod)}</span>`).join('')}</span><span class="sub">${quando(cheio[0])}. Comece a revisar antes.</span></div>` : '';
  const bloco = Object.keys(dias).length ? Object.entries(dias).map(([d, l]) => `<div class="dia" id="dia-${d}"><div class="d">${esc(rotulo(d))}<small>${quando(d)}</small></div>${l.map(linhaEvento).join('')}</div>`).join('')
    : '<p>Nenhum prazo nos próximos 7 dias.</p>';
  const nAval = semana.filter(aval).length;
  return `<section class="bento">
    <div class="w w-hero"><div><p class="kick">${ddmm(hoje)} — ${ddmm(fim)} · 2º semestre 2026</p><h1>Esta semana</h1><p class="resumo"><b>${nAval} avaliações e entregas</b> e ${semana.length} itens nos próximos 7 dias.</p></div>
      <div class="barras" role="img" aria-label="Quantidade de itens em cada um dos próximos 7 dias; barras vermelhas têm prova">${barras}</div></div>
    ${wProx}${wHoje}${wCheio}</section>
  ${bloco}
  <h2>Depois disso</h2>${depois.length ? Object.entries(depois.reduce((g, e) => ((g[e.d] ||= []).push(e), g), {})).map(([d, l]) => `<div class="dia" id="dia-${d}"><div class="d">${esc(rotulo(d))}<small>${quando(d)}</small></div>${l.map(linhaEvento).join('')}</div>`).join('') : '<p>Nada marcado.</p>'}
  <p style="margin-top:24px"><a class="btn" href="#backup">Levar as datas para a Agenda</a></p>`;
}

/* ---------- calendário ---------- */
function vCalendario() {
  if (!mesAtual) { const h = dt(hojeISO()); mesAtual = [h.getFullYear(), h.getMonth()]; }
  const [a, mi] = mesAtual, prim = new Date(a, mi, 1, 12), ini = new Date(prim); ini.setDate(1 - prim.getDay());
  const porDia = {}; eventos().forEach(e => (porDia[e.d] ||= []).push(e));
  let cels = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(ini); d.setDate(ini.getDate() + i); const s = iso(d);
    const evs = (porDia[s] || []).map(e => { const c = e.m ? e.m.cor : e.tipo === 'Prazo' ? '#d9a441' : e.tipo === 'Sem aula' ? '#b9b4aa' : '#2a9fb4'; return `<a class="ev" href="${e.m ? '#m-' + esc(e.m.cod) : '#inicio'}" title="${esc((e.m ? e.m.nome + ': ' : '') + e.t)}"><i style="background:${esc(c)}"></i><span>${e.m ? '<b>' + esc(e.m.cod) + '</b> ' : ''}${esc(e.t)}</span></a>`; }).join('');
    cels += `<div class="cel${d.getMonth() !== mi ? ' fora' : ''}${s === hojeISO() ? ' hoje' : ''}"><span class="num">${d.getDate()}</span>${evs}</div>`;
  }
  return `<h1 class="titulo-pag">${MESES[mi][0].toUpperCase() + MESES[mi].slice(1)} <span style="color:var(--soft)">${a}</span></h1><div class="legenda"><button class="btn" data-mes="-1">Mês anterior</button><button class="btn" data-mes="1">Próximo mês</button></div>
  <div class="legenda">${materias().map(m => chip(m) ).join('')}</div>
  <div class="mes">${DIAS.map(d => `<div class="h">${d}</div>`).join('')}${cels}</div>`;
}

/* ---------- matérias ---------- */
const SITUACOES = [['passei', 'Passei'], ['exame', 'Exame'], ['reprovei', 'Reprovei']];
function sitAuto(m) {
  try {
    if (!m.media || !m.media.campos) return null;
    const r = resultado(m);
    const v = r.selo === 'Aprovado' || r.selo === 'Já garantido' ? 'passei' : r.selo === 'Exame' || r.selo === 'Mire no exame' ? 'exame' : r.selo === 'Reprovado' ? 'reprovei' : '';
    return v ? { v, num: r.num, rot: r.rot, tipo: r.selo } : null;
  } catch (x) { return null; }
}
const situacao = m => (E.situacao || {})[m.cod] || (sitAuto(m) || {}).v || '';
const fechada = m => /^(passei|reprovei)$/.test(situacao(m));
function botoesSituacao(m) {
  const manual = (E.situacao || {})[m.cod] || '', auto = sitAuto(m), s = situacao(m);
  const idx = Math.max(0, SITUACOES.findIndex(x => x[0] === s));
  const aviso = manual
    ? `<span class="sitinfo">Você marcou à mão. <button type="button" class="sitauto" data-sitauto="${esc(m.cod)}">Voltar ao automático</button></span>`
    : auto
      ? `<span class="sitinfo"><i class="pulso"></i>Automático pelas suas notas: ${esc(auto.tipo.toLowerCase())}${auto.v === 'passei' && auto.num ? ' (média ' + esc(auto.num) + ')' : ''}</span>`
      : `<span class="sitinfo">Digite as notas na página da matéria e isso se marca sozinho.</span>`;
  return `<div class="msit"><div class="seg${s ? '' : ' vazio'}" role="group" aria-label="Como terminou ${esc(m.cod)}" style="--i:${idx}">${s ? '<span class="seg-luz ' + s + '"></span>' : ''}${SITUACOES.map(([k, t]) => `<button type="button" class="${s === k ? 'on' : ''}" data-sit="${esc(m.cod)}" data-v="${k}" aria-pressed="${s === k}">${t}</button>`).join('')}</div>${aviso}</div>`;
}
function vMaterias() {
  const hoje = hojeISO();
  const prox = m => { const l = (m.eventos || []).filter(e => e.d >= hoje && e.tipo !== 'Sem aula').sort((a,b) => a.d.localeCompare(b.d)); return l.find(e => /Prova|Exame|Teste|Entrega/.test(e.tipo)) || l[0]; };
  const card = m => {
    const p = prox(m), tot = (m.aulas || []).length, feitos = (m.aulas || []).filter((_, i) => E.estudados[m.cod + '|' + i]).length, pct = tot ? feitos / tot : 0;
    const urg = p && /Prova|Exame|Teste|Entrega/.test(p.tipo), f = p ? faltam(p.d) : 0;
    const C = 2 * Math.PI * 12;
    const s = situacao(m);
    return `<div class="mcard${fechada(m) ? ' fim' : ''}" style="--c:${esc(m.cor)}"><a class="mlink" href="#m-${esc(m.cod)}">
      <div class="mtopo"><span class="micone">${esc(sigla(m))}</span><span><span class="mcod">${esc(m.cod)}</span><span class="mnome">${esc(m.nome)}</span></span><span class="monde">${esc(m.onde || '')}</span></div>
      <div class="mtick${urg ? ' urg' : ''}">${p ? `${f === 0 ? '<span class="cnt hoje"><b>!</b><small>hoje</small></span>' : `<span class="cnt">${f}<small>${f === 1 ? 'dia' : 'dias'}</small></span>`}<span><span class="mquando">${esc(rotulo(p.d))}</span><span class="mtt">${esc(p.t)}</span></span>` : '<span class="cnt">–</span><span><span class="mquando">Sem prazos</span><span class="mtt">Nada marcado pela frente</span></span>'}</div>
      <div class="mrodape"><svg class="anel" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12" fill="none" stroke="#e5e5ea" stroke-width="4"/><circle cx="15" cy="15" r="12" fill="none" stroke="${esc(m.cor)}" stroke-width="4" stroke-linecap="round" stroke-opacity="${pct ? 1 : 0}" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}"/></svg>${feitos} de ${tot} assuntos estudados</div></a>${s ? `<span class="mselo ${s}">${esc(SITUACOES.find(x => x[0] === s)[1])}</span>` : ''}${botoesSituacao(m)}</div>`;
  };
  const grupos = {}, prontas = []; materias().forEach(m => fechada(m) ? prontas.push(m) : (grupos[m.sem || 'Sem semestre'] ||= []).push(m));
  const chave = m => { const p = prox(m); return p ? p.d : '9999'; };
  return `<h1 class="titulo-pag">Matérias</h1><p class="sub">Da que tem prazo mais perto para a mais tranquila.</p>` +
    `<p class="sub">No fim do semestre, marque em cada matéria se você <b>passou</b>, vai para <b>exame</b> ou <b>reprovou</b>. As que você fechar saem da lista e da agenda; as de exame continuam.</p>` +
    Object.entries(grupos).sort().reverse().map(([s, l]) => `<h2>${esc(s)}</h2><div class="mgrade">${l.sort((x, y) => (situacao(y) === 'exame') - (situacao(x) === 'exame') || chave(x).localeCompare(chave(y))).map(card).join('')}</div>`).join('') +
    (prontas.length ? `<details class="fechadas"><summary>Matérias fechadas (${prontas.length})</summary><div class="mgrade">${prontas.map(card).join('')}</div></details>` : '') +
    `<p style="margin-top:28px"><a class="btn pri" href="#backup">Adicionar matéria por PDF</a></p>`;
}
function calculadora(m) {
  const md = m.media; if (!md || !md.campos) return '';
  const n = E.notas[m.cod] || {};
  return `<div class="calc">${md.campos.map(([k,p,l]) => `<label>${esc(k)}<input type="text" inputmode="decimal" data-nota="${esc(m.cod)}" data-k="${esc(k)}" value="${esc(n[k] ?? '')}" aria-label="${esc(l)}"></label>`).join('')}</div>
  <div class="res" id="res-${esc(m.cod)}">${resHTML(m)}</div><p class="sub">Digite as notas de 0 a 10 (se vier de 0 a 100, como 97, a conta converte para 9,7). Preencha as que você já sabe; a conta mostra quanto falta.</p>`;
}
function resultado(m) {
  const md = m.media, n = E.notas[m.cod] || {}, num = v => { const x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? null : x; };
  const fmt = x => (Math.round(x * 100) / 100).toLocaleString('pt-BR');
  const k10 = md.escala === 100 ? 10 : 1, aprov = md.aprov / k10;
  const minExame = md.semExame === null || md.semExame === undefined ? 2.5 : md.semExame / k10;
  const nota = k => { const x = num(n[k]); return x === null ? null : x > 10 ? x / 10 : x; };
  const conhecidos = md.campos.filter(([k]) => nota(k) !== null), faltando = md.campos.filter(([k]) => nota(k) === null);
  if (!conhecidos.length) return { tipo: 'vazio', selo: 'Sem notas', num: '', rot: '', txt: 'Digite as notas que você já tem, de 0 a 10.', conta: '' };
  const soma = conhecidos.reduce((s, [k,p]) => s + p * nota(k), 0);
  let conta = conhecidos.map(([k,p]) => fmt(p) + ' × ' + fmt(nota(k))).join(' + ') + ' = ' + fmt(soma);
  if (faltando.length) {
    const pf = faltando.reduce((s, [,p]) => s + p, 0), x = (aprov - soma) / pf;
    const nomes = faltando.map(([k]) => k).join(' e ');
    if (x <= 0) return { tipo: 'ok', selo: 'Já garantido', num: fmt(soma), rot: 'média até agora', txt: 'Você já passa sem exame. Só não deixe de fazer ' + nomes + '.', conta };
    if (x > 10) return { tipo: 'exame', selo: 'Mire no exame', num: fmt(soma), rot: 'média até agora', txt: 'Mesmo com 10 em ' + nomes + ' não dá para passar direto.', conta };
    return { tipo: 'parcial', selo: 'Falta ' + nomes, num: fmt(x), rot: 'mínimo em ' + nomes, txt: 'É o que você precisa tirar para passar sem exame' + (md.fc ? ', sem nenhuma prova abaixo de 5.' : '.'), conta };
  }
  let mp = soma;
  if (md.fc) { const fc = 1 - md.campos.reduce((s, [k]) => s + (nota(k) < 5 ? (5 - nota(k)) / 10 : 0), 0); mp = soma * fc; if (fc < 1) conta += ' × FC ' + fmt(fc) + ' = ' + fmt(mp); }
  if (mp >= aprov) return { tipo: 'ok', selo: 'Aprovado', num: fmt(mp), rot: 'média final', txt: 'Você passa sem exame.', conta };
  if (mp < minExame) return { tipo: 'rep', selo: 'Reprovado', num: fmt(mp), rot: 'média final', txt: 'Abaixo de ' + fmt(minExame) + ', sem direito a exame. Converse com o professor.', conta };
  const e = 2 * aprov - mp;
  return { tipo: 'exame', selo: 'Exame', num: fmt(e), rot: 'nota mínima no exame', txt: 'Sua média é ' + fmt(mp) + '. Com ' + fmt(e) + ' no exame, (média + exame) ÷ 2 chega a ' + fmt(aprov) + '.', conta };
}
function resHTML(m) {
  const r = resultado(m);
  return `<div class="rcard ${r.tipo}"><span class="rselo">${esc(r.selo)}</span>${r.num ? `<div class="rnum">${esc(r.num)}<small>${esc(r.rot)}</small></div>` : ''}<p class="rtxt">${esc(r.txt)}</p>${r.conta ? `<p class="rconta">${esc(r.conta)}</p>` : ''}</div>`;
}
function vMateria(m) {
  const evs = (m.eventos || []).slice().sort((a,b) => a.d.localeCompare(b.d));
  const ests = E.estudados;
  const lista = (t, l) => l && l.length ? `<h3>${t}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  return `<div class="cab"><div class="selo" style="--c:${esc(m.cor)}">${esc(sigla(m))}</div><div><h1>${esc(m.nome)}</h1><div class="sub">${esc(m.sem || '')} · ${esc(m.onde || '')}${m.plano && m.plano !== m.cod ? ' · plano de aula: ' + esc(m.plano) : ''}</div><div class="sub">${esc(m.prof || '')}</div></div></div>
  <section class="sec sitsec"><h2>Como terminou</h2>${botoesSituacao(m)}</section>
  ${(m.alertas || []).length ? `<div class="aviso">${m.alertas.map(a => '<div>' + esc(a) + '</div>').join('')}</div>` : ''}
  <div class="duas">
   <section class="sec"><h2>O que fazer</h2><ul>${(m.fazer || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>Nada pendente.</li>'}</ul></section>
   <section class="sec"><h2>Datas e avaliações</h2><table><thead><tr><th>Data</th><th>O quê</th><th>Peso</th></tr></thead><tbody>${evs.map(e => `<tr><td class="n">${esc(rotulo(e.d))}${e.h ? '<br>' + esc(e.h) : ''}<br><span class="sub">${quando(e.d)}</span></td><td>${esc(e.t)}<span class="tipo ${esc(e.tipo)}">${esc(e.tipo)}</span></td><td class="n">${esc(e.peso || '')}</td></tr>`).join('')}</tbody></table></section>
  </div>
  <section class="sec"><h2>Como a média é calculada</h2><p class="formula-txt">${esc(m.media ? m.media.texto : 'O plano não informa.')}</p>${calculadora(m)}</section>
  <div class="duas">
   <section class="sec"><h2>Assuntos por aula</h2><ul class="aulas">${(m.aulas || []).map(([d,t], i) => { const k = m.cod + '|' + i; return `<li><input type="checkbox" data-est="${esc(k)}"${ests[k] ? ' checked' : ''} aria-label="Já estudei"><span><b>${esc(d)}</b> · ${esc(t)}</span></li>`; }).join('')}</ul></section>
   <section class="sec"><h2>Fórmulas principais</h2><p><span class="ia">Montado pela IA a partir dos assuntos: confira com o material do professor</span></p><table><tbody>${(m.formulas || []).map(([n,f]) => `<tr><td>${esc(n)}</td><td><span class="form">${esc(f)}</span></td></tr>`).join('')}</tbody></table></section>
  </div>
  <section class="sec"><h2>Bibliografia</h2>${lista('Básica', m.biblio && m.biblio.basica)}${lista('Complementar', m.biblio && m.biblio.comp)}<p class="sub">Procure na biblioteca: <a href="https://sbu.unicamp.br">sbu.unicamp.br</a></p></section>
  <section class="sec"><h2>Minhas anotações</h2><textarea id="anot" data-cod="${esc(m.cod)}" placeholder="Resumos, dúvidas para o plantão, o que o professor falou em aula">${esc(E.anotacoes[m.cod] || '')}</textarea><p><button class="btn pri" id="salvar-anot">Salvar anotações</button></p></section>
  <section class="sec"><h2>Ementa</h2><p>${esc(m.ementa || '')}</p></section>`;
}

/* ---------- ler PDF ---------- */
function vBackup() {
  return `<h1 class="titulo-pag">PDF e backup</h1>
  <section class="sec"><h2>Adicionar um PDF</h2>
  <p>Este site é só seu e não usa inteligência artificial paga. Para colocar um plano de aula, lista ou slide novo:</p>
  <ol><li>Abra a conversa do <b>Caderno da faculdade</b> no Claude.</li><li>Anexe o PDF e escreva "coloca no site".</li><li>Em cerca de um minuto, as datas, assuntos, bibliografia e fórmulas aparecem aqui. Recarregue a página.</li></ol></section>
  <section class="sec"><h2>Levar as datas para a Agenda</h2><p>Baixe o arquivo e importe na Agenda da Unicamp: <b>Configurações → Importar e exportar → Importar</b>, agenda <b>Faculdade</b>.</p><p><button class="btn lil" id="ics">Baixar faculdade.ics</button></p></section>
  <section class="sec"><h2>Backup das suas marcações</h2>
  <p>Notas, anotações e quadradinhos ficam guardados <b>neste navegador</b>. Para levar para outro aparelho ou não perder nada, baixe o backup e restaure no outro.</p>
  <p style="display:flex;flex-wrap:wrap;gap:10px"><button class="btn pri" id="bk-baixar">Baixar backup</button><label class="btn" for="bk-arq">Restaurar backup</label><input type="file" id="bk-arq" accept="application/json,.json" hidden></p></section>`;
}
function baixar(nome, texto, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}


/* ---------- grade horária ---------- */
const DSEM = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
const CORG = {'1º semestre':'#5fbccc','3º semestre':'#16707f','5º semestre':'#2a9fb4','7º semestre':'#24476b','9º semestre':'#8c3b5c','Eletivas':'#d9a441','Fora de fase':'#f08c6e'};
function carregarGrade() {
  fetch('grade2027.json?v=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(d => { GRADE = d; if (location.hash === '#grade') desenharGrade(); })
    .catch(() => { const v = $('#vista'); if (v) v.innerHTML = '<p class="aviso">Não consegui carregar a grade. Recarregue a página.</p>'; });
}
function iniciarGrades() {
  const base = ['FA786-A','FA676-A','FA063-A','FA577-A','FA576-A','FA733-A','EM506-B','FA585-A','ET016-A'];
  const novas = { ativa: 'g3', catalogo: 'antigo', lista: [
    { id: 'g2', nome: 'Graduação + estágio', turmas: [...base, 'FA099-B'] },
    { id: 'g3', nome: 'Máximo avanço', turmas: [...base, 'FA125-A', 'FA099-A'] } ] };
  if (!(E.grades && E.grades.lista && E.grades.lista.length)) E.grades = novas;
  E.grades.feitas ||= {};
  E.grades.lista.forEach(g => { if (g.nome === 'Matrícula DAC (25 créditos)') g.nome = 'Matrícula DAC'; });
  if (!E.grades.feitas.dac) { E.grades.feitas.dac = 1; E.grades.lista.push({ id: 'gdac', nome: 'Matrícula DAC', turmas: [...base, 'FA099-B'] }); E.grades.ativa = 'gdac'; salvar(); }
}
const gAtiva = () => E.grades.lista.find(g => g.id === E.grades.ativa) || E.grades.lista[0];
const turma = id => GRADE.turmas.find(t => t.id === id);
const faixas = t => { const r = []; [1,2,3,4,5].forEach(d => { const hs = t.slots.filter(s => s[0] === d).map(s => s[1]).sort((a,b) => a-b); hs.forEach(h => { const u = r[r.length-1]; if (u && u.d === d && u.fim === h) u.fim = h + 1; else r.push({ d, ini: h, fim: h + 1 }); }); }); return r; };
const horario = t => faixas(t).map(f => DSEM[f.d] + ' ' + f.ini + '–' + f.fim + 'h').join(' · ');
function conflitos(lista) {
  const ocup = {}, res = new Set(), pares = [];
  lista.forEach(t => t.slots.forEach(([d,h]) => { const k = d + '-' + h; (ocup[k] ||= []).push(t); }));
  Object.entries(ocup).forEach(([k, ts]) => { if (ts.length > 1) { ts.forEach(t => res.add(t.id)); const [d,h] = k.split('-'); pares.push({ d: +d, h: +h, ts }); } });
  return { ids: res, pares };
}
function vGrade() {
  iniciarGrades();
  if (!GRADE) return '<h1 class="titulo-pag">Grade horária</h1><p>Carregando a grade da FEAGRI…</p>';
  const g = gAtiva(), lista = g.turmas.map(turma).filter(Boolean), cf = conflitos(lista);
  const horas = lista.reduce((s, t) => s + t.slots.length, 0);
  const livres = [1,2,3,4,5].filter(d => !lista.some(t => t.slots.some(s => s[0] === d && s[1] < 12))).map(d => DSEM[d].toLowerCase());
  const H0 = 8, H1 = 21;
  let col = '';
  for (let d = 1; d <= 5; d++) {
    const blocos = [];
    lista.forEach(t => faixas(t).filter(f => f.d === d).forEach(f => blocos.push({ t, ...f })));
    blocos.sort((a, b) => a.ini - b.ini);
    blocos.forEach(b => { const usadas = blocos.filter(o => o !== b && o.faixa !== undefined && o.ini < b.fim && b.ini < o.fim).map(o => o.faixa); let i = 0; while (usadas.includes(i)) i++; b.faixa = i; });
    blocos.forEach(b => b.n = 1 + Math.max(...blocos.filter(o => o.ini < b.fim && b.ini < o.fim).map(o => o.faixa)));
    col += `<div class="gcol" style="grid-column:${d + 1}">${blocos.map(b => { const ruim = cf.ids.has(b.t.id) && cf.pares.some(p => p.d === d && p.h >= b.ini && p.h < b.fim && p.ts.includes(b.t)); return `<div class="gbloco${ruim ? ' choque' : ''}" style="--c:${CORG[b.t.grupo] || '#2a9fb4'};top:calc(${b.ini - H0} * var(--hh));height:calc(${b.fim - b.ini} * var(--hh) - 4px);left:calc(${b.faixa} * 100% / ${b.n});width:calc(100% / ${b.n} - 4px)"><b>${esc(b.t.cod)}${b.t.turma ? ' <small>' + esc(b.t.turma) + '</small>' : ''}</b><span>${esc(b.t.nome || b.t.grupo)}</span><em>${b.ini}–${b.fim}h${b.t.sala ? ' · ' + esc(b.t.sala) : ''}</em><button class="gx" data-gtira="${esc(b.t.id)}" aria-label="Tirar ${esc(b.t.cod)} da grade">×</button></div>`; }).join('')}</div>`;
  }
  const linhas = Array.from({ length: H1 - H0 }, (_, i) => `<div class="gh" style="grid-row:${i + 2}">${H0 + i}h</div>`).join('');
  const cab = [1,2,3,4,5].map(d => `<div class="gd" style="grid-column:${d + 1}">${['','Segunda','Terça','Quarta','Quinta','Sexta'][d]}</div>`).join('');
  const abas = E.grades.lista.map(x => `<button class="gaba"${x.id === g.id ? ' aria-current="true"' : ''} data-gaba="${esc(x.id)}">${esc(x.nome)}<small>${x.turmas.length}</small></button>`).join('');
  const avisos = cf.pares.length ? `<div class="galerta"><b>Choque de horário</b>${[...new Map(cf.pares.map(p => [p.ts.map(t => t.id).sort().join('+') + p.d, p])).values()].map(p => `<p>${esc(p.ts.map(t => t.cod).join(' e '))} na ${['','segunda','terça','quarta','quinta','sexta'][p.d]} às ${p.h}h</p>`).join('')}</div>` : '';
  return `<h1 class="titulo-pag">Grade horária</h1>
  <p class="gsub">${esc(GRADE.semestre)} · FEAGRI. Monte quantas grades quiser e compare.</p>
  <div class="gabas">${abas}<button class="gaba nova" data-gnova="1">+ Nova grade</button></div>
  <div class="gnome"><label for="gnome">Nome desta grade</label><input id="gnome" value="${esc(g.nome)}"><button class="btn lil" data-gdup="1">Duplicar</button>${E.grades.lista.length > 1 ? '<button class="btn lil" data-gapaga="1">Apagar</button>' : ''}</div>
  <div class="gnum"><div><span>Disciplinas</span><b>${lista.length}</b></div><div><span>Créditos</span><b>${lista.reduce((s, t) => s + (t.cr || 0), 0)}${lista.some(t => !t.cr) ? '<small> + ?</small>' : ''}</b></div><div><span>Horas por semana</span><b>${horas}h</b></div><div class="${cf.pares.length ? 'mal' : 'bem'}"><span>Choques</span><b>${new Set(cf.pares.map(p => p.ts.map(t => t.id).sort().join('+'))).size}</b></div><div><span>Manhãs livres</span><b>${livres.length ? livres.join(', ') : 'nenhuma'}</b></div></div>
  ${avisos}
  <div class="glayout">
    <div class="gsemana" style="--linhas:${H1 - H0}">${cab}${linhas}<div class="galmoco" style="top:calc(var(--cab) + (12 - ${H0}) * var(--hh))">almoço</div>${col}</div>
    <aside class="gcat"><h2>Adicionar disciplina</h2>
      <input id="gbusca" type="search" placeholder="Busque por código ou nome" value="${esc(gBusca)}" autocomplete="off">
      <div class="gfiltros">${['Todas', ...Object.keys(CORG).filter(k => GRADE.turmas.some(t => t.grupo === k))].map(k => `<button data-ggrupo="${esc(k)}"${gGrupo === k ? ' aria-current="true"' : ''}>${esc(k.replace(' semestre', ' sem'))}</button>`).join('')}</div>
      <label class="gcatalogo"><input type="checkbox" id="gcatalogo"${E.grades.catalogo === 'antigo' ? ' checked' : ''}> Só o meu catálogo (2017 a 2022, em preto no PDF)</label>
      <div id="glista">${listaCat(g)}</div></aside>
  </div>`;
}
function listaCat(g) {
  const q = gBusca.trim().toLowerCase(), sel = new Set(g.turmas), lista = g.turmas.map(turma).filter(Boolean);
  const itens = GRADE.turmas.filter(t => (gGrupo === 'Todas' || t.grupo === gGrupo) && (E.grades.catalogo !== 'antigo' || t.catalogo !== 'novo') && (!q || (t.cod + ' ' + t.nome).toLowerCase().includes(q.replace(/\s/g, '')) || t.nome.toLowerCase().includes(q)));
  if (!itens.length) return '<p class="gvazio">Nada encontrado.</p>';
  return itens.map(t => {
    const tem = sel.has(t.id), choca = !tem && lista.some(o => o.cod !== t.cod && o.slots.some(s => t.slots.some(x => x[0] === s[0] && x[1] === s[1])));
    return `<button class="gitem${tem ? ' tem' : ''}" data-gpoe="${esc(t.id)}" style="--c:${CORG[t.grupo]}" aria-pressed="${tem}">
    <span class="gi-c"><b>${esc(t.cod)}</b>${t.turma ? ' turma ' + esc(t.turma) : ''}${t.cr ? ' · ' + t.cr + ' créditos' : ''}${t.catalogo === 'novo' ? ' <i class="gcat-n">2023+</i>' : ''}</span>
    <span class="gi-n">${esc(t.nome || t.grupo)}</span><span class="gi-h">${esc(horario(t))}${choca ? ' · <i class="gchoca">choca</i>' : ''}</span>${t.obs ? `<span class="gi-o">${esc(t.obs)}</span>` : ''}
    <span class="gi-b">${tem ? '✓' : '+'}</span></button>`;
  }).join('');
}
function desenharGrade() { const v = $('#vista'), y = scrollY; v.innerHTML = vGrade(); scrollTo(0, y); }
function mexerGrade(f) { f(gAtiva()); salvar(); desenharGrade(); }
document.addEventListener('click', e => {
  const sa = e.target.closest('[data-sitauto]');
  if (sa) { e.preventDefault(); delete (E.situacao || {})[sa.dataset.sitauto]; salvar(); const y = scrollY; render(); scrollTo(0, y); return; }
  const sb = e.target.closest('[data-sit]');
  if (sb) { e.preventDefault(); E.situacao ||= {}; const c = sb.dataset.sit, v = sb.dataset.v; const m = materias().find(x => x.cod === c), au = m && sitAuto(m);
    if ((au && au.v === v) || E.situacao[c] === v) delete E.situacao[c]; else E.situacao[c] = v; salvar(); const y = scrollY; render(); scrollTo(0, y); return; }
  const b = e.target.closest('[data-gaba],[data-gnova],[data-gdup],[data-gapaga],[data-ggrupo],[data-gpoe],[data-gtira]'); if (!b || !GRADE) return;
  const d = b.dataset;
  if (d.gaba) { E.grades.ativa = d.gaba; salvar(); desenharGrade(); }
  else if (d.gnova || d.gdup) { const g = gAtiva(), id = 'g' + Date.now(); E.grades.lista.push({ id, nome: d.gdup ? g.nome + ' (cópia)' : 'Grade ' + (E.grades.lista.length + 1), turmas: d.gdup ? [...g.turmas] : [] }); E.grades.ativa = id; salvar(); desenharGrade(); }
  else if (d.gapaga) { if (E.grades.lista.length < 2) return; E.grades.lista = E.grades.lista.filter(g => g.id !== E.grades.ativa); E.grades.ativa = E.grades.lista[0].id; salvar(); desenharGrade(); status('Grade apagada.'); }
  else if (d.ggrupo) { gGrupo = d.ggrupo; desenharGrade(); }
  else if (d.gtira) mexerGrade(g => g.turmas = g.turmas.filter(x => x !== d.gtira));
  else if (d.gpoe) { const t = turma(d.gpoe); mexerGrade(g => { if (g.turmas.includes(t.id)) g.turmas = g.turmas.filter(x => x !== t.id); else g.turmas = [...g.turmas.filter(x => (turma(x) || {}).cod !== t.cod), t.id]; }); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'gbusca') { gBusca = e.target.value; $('#glista').innerHTML = listaCat(gAtiva()); }
  if (e.target.id === 'gnome') { gAtiva().nome = e.target.value || 'Sem nome'; const a = document.querySelector('.gaba[aria-current]'); if (a) a.firstChild.textContent = gAtiva().nome; }
});
document.addEventListener('change', e => {
  if (e.target.id === 'gnome') salvar();
  if (e.target.id === 'gcatalogo') { E.grades.catalogo = e.target.checked ? 'antigo' : 'todos'; salvar(); desenharGrade(); }
});

/* ---------- .ics ---------- */
function ics() {
  const L = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Caderno da faculdade//PT','CALSCALE:GREGORIAN','X-WR-CALNAME:Faculdade','X-WR-TIMEZONE:America/Sao_Paulo'];
  const t = s => String(s).replace(/[\\,;]/g, c => '\\' + c).replace(/\n/g, '\\n');
  eventos().filter(e => e.d >= hojeISO()).forEach(e => {
    const d = e.d.replace(/-/g, ''), nome = (e.m ? '[' + e.m.cod + '] ' : '') + e.t;
    L.push('BEGIN:VEVENT', 'UID:' + (idEv(e.m, e).replace(/[^\w|-]/g, '') + '@caderno-faculdade'), 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z');
    if (e.h) { const [h, mi] = e.h.split(':').map(Number), fim = String(h + 2).padStart(2, '0') + String(mi).padStart(2, '0'); L.push('DTSTART;TZID=America/Sao_Paulo:' + d + 'T' + e.h.replace(':', '') + '00', 'DTEND;TZID=America/Sao_Paulo:' + d + 'T' + fim + '00'); }
    else L.push('DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + somaDias(e.d, 1).replace(/-/g, ''));
    L.push('SUMMARY:' + t(nome), 'DESCRIPTION:' + t((e.m ? e.m.nome : 'Calendário Unicamp') + (e.peso ? ' · vale ' + e.peso : '')));
    if (/Prova|Teste|Entrega|Exame|Prazo/.test(e.tipo)) L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:' + t(nome),'TRIGGER:-P1D','END:VALARM','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:' + t(nome),'TRIGGER:-PT3H','END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}

/* ---------- eventos da página ---------- */
document.addEventListener('change', e => {
  const a = e.target;
  if (a.dataset.feito) { E.feitos[a.dataset.feito] = a.checked || undefined; a.closest('.item').classList.toggle('feito', a.checked); salvar(); }
  if (a.dataset.est) { E.estudados[a.dataset.est] = a.checked || undefined; salvar(); }
  if (a.id === 'bk-arq' && a.files[0]) {
    a.files[0].text().then(t => { const d = JSON.parse(t); if (!d || typeof d !== 'object') throw 0; E = Object.assign({ feitos: {}, estudados: {}, notas: {}, anotacoes: {}, extras: [] }, d); if (location.hash === '#grade') render(); salvar(); status('Backup restaurado.'); })
      .catch(() => status('Esse arquivo não é um backup do caderno.'));
  }
});
document.addEventListener('input', e => {
  const a = e.target;
  if (a.dataset.nota) { (E.notas[a.dataset.nota] ||= {})[a.dataset.k] = a.value; const m = porCod(a.dataset.nota); $('#res-' + CSS.escape(m.cod)).innerHTML = resHTML(m); const ss = $('.sitsec'); if (ss) ss.innerHTML = '<h2>Como terminou</h2>' + botoesSituacao(m); }
});
document.addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.nota) salvar(); });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ir) {
    const alvo = document.getElementById('dia-' + b.dataset.ir);
    if (alvo) { const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches; alvo.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); alvo.classList.remove('pisca'); void alvo.offsetWidth; alvo.classList.add('pisca'); }
    return;
  }
  if (b.dataset.mes) { mesAtual = [mesAtual[0], mesAtual[1] + Number(b.dataset.mes)]; if (mesAtual[1] < 0) mesAtual = [mesAtual[0] - 1, 11]; if (mesAtual[1] > 11) mesAtual = [mesAtual[0] + 1, 0]; render(); }
  if (b.id === 'salvar-anot') { const t = $('#anot'); E.anotacoes[t.dataset.cod] = t.value; salvar(true); }
  if (b.id === 'ics') { baixar('faculdade.ics', ics(), 'text/calendar'); status('Arquivo faculdade.ics baixado.'); }
  if (b.id === 'bk-baixar') { baixar('caderno-backup-' + hojeISO() + '.json', JSON.stringify(E, null, 1), 'application/json'); status('Backup baixado.'); }
});
window.addEventListener('hashchange', render);
fetch('materias.json?v=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(d => { SEM = d; render(); })
  .catch(() => { $('#vista').innerHTML = '<p class="aviso">Não consegui carregar as matérias. Recarregue a página.</p>'; });
}
