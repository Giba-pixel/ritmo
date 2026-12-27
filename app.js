const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => iso(new Date());
const dataBR = s => s ? s.split('-').reverse().join('/') : '';
const br = (n, c = 1) => n == null || n === '' || isNaN(n) ? '–' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: c });
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const tempo = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.round(s % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const segundos = v => { const p = String(v).trim().split(':').map(Number); if (p.some(n => !isFinite(n) || n < 0) || p.length > 3) return 0; return p.length === 1 ? p[0] * 60 : p.reduce((a, n) => a * 60 + n, 0); };
const ritmo = d => d.km > 0 && d.seg > 0 ? tempo(Math.round(d.seg / d.km)) : '–';
const segunda = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };

const S = { user: null, precisaAdmin: false, registros: [], fichas: [], pesagens: [], plano: null, mes: new Date(), troca: false, entrada: 'entrar', pessoas: [], sugestao: null, opcoes: { objetivo: 'Condicionar', nivel: 'Iniciante', dias: 3, restricoes: '' } };
let instalar = null, cronometro = null;

/* ---------- utilidades de tela ---------- */
const ICONES = { inicio: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>', treino: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>', corrida: '<circle cx="14" cy="4" r="2"/><path d="M6 21l4-6 1-6 5 4h3M11 9l-4 1-1 3M11 15l4 2 1 4"/>', historico: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', corpo: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 9a6 6 0 018 0M12 11l2-3"/>', dieta: '<path d="M5 3v7a3 3 0 006 0V3M8 3v18M18 21V3c-3 2-4 5-4 9h4"/>', pessoas: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 5a3.5 3.5 0 010 7M18 15c2.5.5 4 2.5 4 6"/>' };
const icone = n => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;
function aviso(m) { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(a.t); a.t = setTimeout(() => a.hidden = true, 3800); }
function abrir(html) { const m = $('#modal'); m.innerHTML = `<div role="dialog" aria-modal="true" class="col">${html}<button class="btn sec" data-a="fechar">Fechar</button></div>`; m.hidden = false; }
function fechar() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
function confirmar(pergunta, fn) { abrir(`<h2>${esc(pergunta)}</h2><button class="btn" data-a="sim">Sim, confirmar</button>`); S.sim = fn; }
const topo = (t, sub) => `<header class="topo"><div><div class="mu pq">${esc(sub)}</div><h1>${esc(t)}</h1></div><a class="avatar" href="#conta" aria-label="Cores e conta">${esc(S.user.nome.slice(0, 2).toUpperCase())}</a></header>`;
const barras = (vals, rotulos) => { const m = Math.max(...vals, 1); return `<div class="barras">${vals.map((v, i) => `<div><span>${br(v)}</span><i style="height:${Math.max(3, v / m * 100)}px"></i><span>${rotulos[i]}</span></div>`).join('')}</div>`; };
const semanas = (lista, valor, n = 6) => { const ini = segunda(new Date()), v = [], r = []; for (let i = n - 1; i >= 0; i--) { const a = new Date(ini); a.setDate(a.getDate() - 7 * i); const b = new Date(a); b.setDate(b.getDate() + 6); v.push(Math.round(lista.filter(x => x.data >= iso(a) && x.data <= iso(b)).reduce((s, x) => s + valor(x), 0) * 10) / 10); r.push(a.getDate() + '/' + (a.getMonth() + 1)); } return [v, r]; };

function descrever(r) {
  const d = r.dados;
  if (r.tipo === 'corrida') return { t: d.tipo === 'Caminhada' ? 'Caminhada' : 'Corrida ' + String(d.tipo || '').toLowerCase(), s: `${dataBR(r.data)} · ${br(d.km, 2)} km em ${tempo(d.seg)}`, v: ritmo(d) + '/km', c: 'var(--c1)' };
  if (r.tipo === 'musculacao') return { t: d.nome || 'Musculação', s: `${dataBR(r.data)} · ${d.duracao_min || 0} min`, v: br(volume(d), 0) + ' kg', c: 'var(--c2)' };
  return { t: d.atividade || 'Atividade', s: `${dataBR(r.data)} · ${d.min || 0} min${d.km ? ' · ' + br(d.km, 2) + ' km' : ''}`, v: '', c: 'var(--c3)' };
}
const volume = d => (d.exercicios || []).reduce((a, e) => a + e.series.reduce((s, x) => s + (num(x.reps) || 0) * (num(x.kg) || 0), 0), 0);
const linhaReg = (r, apagar) => { const x = descrever(r); return `<div class="item"><div><b>${esc(x.t)}</b><div class="mu pq">${esc(x.s)}${r.dados.obs ? ' · ' + esc(r.dados.obs) : ''}</div></div><span class="num" style="font-size:13px;color:${x.c}">${x.v}</span>${apagar ? `<button class="x" data-a="apagar" data-id="${esc(r.id)}" aria-label="Excluir ${esc(x.t)}">✕</button>` : ''}</div>`; };
const vazio = t => `<p class="mu" style="margin:6px 0">${t}</p>`;

/* ---------- dados ---------- */
async function carregar() {
  const u = S.user.id;
  const l = async t => (await api('lista', { tabela: t })).itens;
  const [r, f, p, pl] = await Promise.all(DEMO ? [] : ['registros', 'fichas', 'pesagens', 'planos'].map(l));
  if (DEMO) { S.registros = await l('registros'); S.fichas = await l('fichas'); S.pesagens = await l('pesagens'); S.plano = (await l('planos'))[0] || null; }
  else { S.registros = r; S.fichas = f; S.pesagens = p; S.plano = pl[0] || null; }
  const todos = DEMO ? await l('planos') : pl;
  S.plano = todos.find(x => x.dados.tipo !== 'meta') || null; S.meta = todos.find(x => x.dados.tipo === 'meta') || null;
  S.registros = S.registros.map(x => ({ ...x, tipo: x.dados.tipoReg }));
  S.fichas.sort((a, b) => a.dados.nome.localeCompare(b.dados.nome));
  S.pesagens.sort((a, b) => b.data.localeCompare(a.data));
}
const salvar = (tabela, item) => api('salvar', { tabela, item });
const registrar = (tipo, data, dados) => salvar('registros', { data, dados: { ...dados, tipoReg: tipo } });
const chave = k => `ritmo-${k}-${S.user.id}`;
const tema = () => document.documentElement.dataset.tema = (S.user && Guarda.ler(chave('tema'))) || 'dourado';
const planoDados = () => S.plano ? S.plano.dados : PLANO_PADRAO();
async function salvarPlano(d) { const r = await salvar('planos', { id: S.plano?.id, dados: d }); S.plano = r.item; }

/* ---------- telas ---------- */
const TELAS = {};
// lembrete automático: passou de 30 dias sem backup (ou nunca fez e já tem registros)
function avisoBackup() {
  const ult = Guarda.ler(chave('backup')), dias = ult ? Math.floor((Date.now() - new Date(ult + 'T12:00:00')) / 864e5) : (S.registros.length >= 5 ? 99 : 0);
  return dias >= 30 ? `<div class="card col"><b>Faça uma cópia de segurança</b><div class="mu pq">${ult ? 'Faz ' + dias + ' dias do último backup.' : 'Você ainda não baixou nenhum backup.'} Leva 2 segundos.</div><button class="btn sec mini" data-a="backup">Baixar backup</button></div>` : '';
}
TELAS.inicio = () => {
  const r = S.registros, ini = segunda(new Date()), mes = hoje().slice(0, 7), doMes = r.filter(x => x.data.startsWith(mes));
  const semana = Array.from({ length: 7 }, (_, i) => { const d = new Date(ini); d.setDate(d.getDate() + i); return r.filter(x => x.data === iso(d)); });
  const feitos = semana.filter(x => x.length).length;
  const min = doMes.reduce((a, x) => a + (x.tipo === 'corrida' ? x.dados.seg / 60 : x.dados.duracao_min || x.dados.min || 0), 0);
  const [v, rot] = semanas(r, () => 1);
  return topo('Olá, ' + S.user.nome.split(' ')[0], new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })) +
    proximaPesagem() + avisoBackup() + `<div class="card"><div class="topo"><h2>Meta da semana</h2><b style="color:var(--ac)">${feitos} de ${S.user.meta} dias</b></div><div class="dias" style="margin-top:10px">${semana.map((x, i) => `<div>${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][i]}<i style="${x.length ? 'background:var(--' + (x[0].tipo === 'corrida' ? 'c1' : x[0].tipo === 'musculacao' ? 'c2' : 'c3') + ')' : ''}" title="${x.length ? x.length + ' atividade(s)' : 'sem atividade'}"></i></div>`).join('')}</div></div>
    <div class="grade"><div class="card"><div class="num" style="color:var(--c2)">${doMes.filter(x => x.tipo === 'musculacao').length}</div><div class="mu pq">treinos no mês</div></div><div class="card"><div class="num" style="color:var(--c1)">${br(doMes.filter(x => x.tipo === 'corrida').reduce((a, x) => a + x.dados.km, 0))}</div><div class="mu pq">km no mês</div></div><div class="card"><div class="num" style="color:var(--c3)">${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}</div><div class="mu pq">tempo ativo</div></div></div>
    <div class="lin iguais"><a class="btn" href="#treino">${icone('treino')}Iniciar treino</a><a class="btn c1" href="#corrida">${icone('corrida')}Registrar corrida</a></div>
    <div class="duas"><div class="card col"><h2>Atividades por semana</h2>${barras(v, rot)}</div><div class="card"><h2>Últimas atividades</h2>${r.slice(0, 4).map(x => linhaReg(x)).join('') || vazio('Nada registrado ainda. Comece por um treino ou uma corrida.')}</div></div>`;
};

TELAS.treino = () => {
  const rascunho = Guarda.ler(chave('treino'));
  return topo('Musculação', 'Suas fichas de treino') +
    (rascunho ? `<a class="btn" href="#treinar">Continuar treino: ${esc(rascunho.nome)}</a>` : '') +
    `<div class="lin iguais"><a class="btn sec" href="#montar">Montar automático</a><button class="btn sec" data-a="ficha">+ Nova ficha</button></div>
    <div class="duas">${S.fichas.map(f => `<div class="card col"><div class="topo"><h2>${esc(f.dados.nome)}</h2><div><button class="btn sec mini" data-a="ficha" data-id="${esc(f.id)}">Editar</button><button class="x" data-a="apagar" data-id="${esc(f.id)}" aria-label="Excluir ficha">✕</button></div></div>
      <div>${f.dados.exercicios.map((e, i) => `<div class="item"><div><b>${esc(e.nome)}</b><div class="mu pq">${esc(e.series)} séries · ${esc(e.reps)}${e.carga ? ' · ' + esc(e.carga) + ' kg' : ''}</div></div><button class="btn sec mini" data-a="video" data-f="${esc(f.id)}" data-i="${i}">▶ Vídeo</button></div>`).join('')}</div>
      <button class="btn" data-a="iniciar" data-id="${esc(f.id)}">Iniciar este treino</button></div>`).join('')}</div>` +
    (S.fichas.length ? '' : `<div class="card">${vazio('Você ainda não tem fichas. Use “Montar automático” ou crie a sua.')}</div>`);
};

// cardio dentro do treino: um toque para começar e um para parar, sem digitar
let relogioCardio = null;
function cardioMostrar() {
  const t = Guarda.ler(chave('treino')), el = document.getElementById('cardio-tempo');
  if (!t?.cardio || t.cardio.fim || !el) { clearInterval(relogioCardio); relogioCardio = null; return; }
  el.textContent = tempo(Math.max(0, Math.floor((Date.now() - t.cardio.inicio) / 1000)));
}
function cartaoCardio(t) {
  const c = t.cardio;
  if (!c) return `<div class="card col"><h2>Cardio (opcional)</h2><div class="mu pq">Toque para começar e, ao terminar, em Parar. Ele entra sozinho quando você finalizar o treino.</div><div class="lin iguais">${['Caminhada', 'Corrida', 'Bicicleta'].map(a => `<button class="btn sec mini" data-a="cardioIniciar" data-v="${a}">${a}</button>`).join('')}</div></div>`;
  if (c.fim) return `<div class="card col"><div class="topo"><div><h2>${esc(c.atividade)}</h2><div class="mu pq">${Math.max(1, Math.round((c.fim - c.inicio) / 60000))} min feitos. Entra ao finalizar o treino.</div></div><button class="btn sec mini" data-a="cardioRemover">Remover</button></div></div>`;
  if (!relogioCardio) relogioCardio = setInterval(cardioMostrar, 1000);
  setTimeout(cardioMostrar);
  return `<div class="card col"><div class="topo"><h2>${esc(c.atividade)} em andamento</h2><span class="tag" style="color:var(--c1)">cardio</span></div><div style="text-align:center"><div class="num" style="font-size:40px;color:var(--c1)" id="cardio-tempo">0:00</div></div><button class="btn sec" data-a="cardioParar">Parar cardio</button></div>`;
}

TELAS.treinar = () => {
  const t = Guarda.ler(chave('treino'));
  if (!t) return TELAS.treino();
  return topo(t.nome, 'Treino em andamento') + t.exercicios.map((e, i) => `<div class="card col"><div class="topo"><div><h2>${esc(e.nome)}</h2><div class="mu pq">${e.ultima ? 'última vez: ' + esc(e.ultima) + ' kg' : 'primeira vez'}</div>${e.sobe ? `<div class="pq" style="color:var(--c1)">↑ Você bateu todas as séries. Sugerimos subir ${br(e.sobe)} kg.</div>` : ''}</div><button class="btn sec mini" data-a="video" data-t="1" data-i="${i}">▶ Vídeo</button></div>
    ${e.series.map((s, j) => `<div class="serie"><span class="mu">${j + 1}ª</span><input aria-label="Repetições da série ${j + 1}" data-serie="${i},${j},reps" value="${esc(s.reps)}" inputmode="numeric" placeholder="reps"><input aria-label="Carga em kg da série ${j + 1}" data-serie="${i},${j},kg" value="${esc(s.kg)}" inputmode="decimal" placeholder="kg"><button class="ok" data-a="serie" data-i="${i}" data-j="${j}" aria-pressed="${!!s.ok}" aria-label="Série ${j + 1} feita">✓</button></div>`).join('')}
    <button class="btn sec mini" data-a="maisSerie" data-i="${i}">+ Série</button></div>`).join('') +
    `<div class="card descanso" id="descanso" hidden><div class="topo"><div><div class="mu pq">Descanso</div><div class="num" style="color:var(--ac)" id="seg"></div></div><div><button class="btn sec mini" data-a="mais15">+15 s</button> <button class="btn sec mini" data-a="pular">Pular</button></div></div></div>
    ${cartaoCardio(t)}
    <button class="btn" data-a="finalizar">Finalizar treino</button><button class="btn sec" data-a="descartar">Descartar</button>`;
};

/* ---------- corrida com GPS ---------- */
// o estado fica salvo no aparelho para não se perder se a página recarregar
let vigia = null, relogio = null, telaLigada = null, sinalGps = 'Procurando o GPS…';
const gpsLer = () => Guarda.ler(chave('gps'));
const gpsGravar = g => Guarda.gravar(chave('gps'), g);
const gpsSegundos = g => Math.floor((g.acum + (g.inicio ? Date.now() - g.inicio : 0)) / 1000);
function distancia(a, b) { // metros entre dois pontos (haversine)
  const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
function gpsPonto(pos) {
  const g = gpsLer();
  if (!g) return gpsDesligar();
  const c = pos.coords, novo = { lat: c.latitude, lon: c.longitude, t: pos.timestamp };
  if (c.accuracy > 30) sinalGps = `Sinal fraco (${Math.round(c.accuracy)} m). Vá para um lugar aberto.`;
  else {
    sinalGps = `GPS ok (precisão de ${Math.round(c.accuracy)} m)`;
    if (g.inicio) {
      if (!g.ultimo) g.ultimo = novo;
      else {
        const d = distancia(g.ultimo, novo), dt = (novo.t - g.ultimo.t) / 1000;
        if (d >= Math.max(5, c.accuracy / 2)) { // parado, o GPS oscila: ignora passos muito curtos
          if (dt > 0 && d / dt <= 8) g.metros += d; // acima de 8 m/s é salto do GPS
          g.ultimo = novo;
        }
      }
      gpsGravar(g);
    }
  }
  gpsMostrar();
}
function gpsErro(e) {
  sinalGps = e.code === 1 ? 'Localização bloqueada. Libere a permissão de localização deste site nas configurações do navegador.' : 'Sem sinal de GPS no momento.';
  gpsMostrar();
}
async function manterTela() {
  try { telaLigada = await navigator.wakeLock?.request('screen'); } catch (e) { telaLigada = null; }
}
function gpsLigar() {
  if (!navigator.geolocation) return gpsErro({ code: 2 });
  if (vigia === null) vigia = navigator.geolocation.watchPosition(gpsPonto, gpsErro, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  if (!relogio) relogio = setInterval(gpsMostrar, 1000);
  manterTela();
}
function gpsDesligar() {
  if (vigia !== null) navigator.geolocation.clearWatch(vigia);
  clearInterval(relogio); vigia = relogio = null; sinalGps = 'Procurando o GPS…';
  telaLigada?.release().catch(() => {}); telaLigada = null;
}
function gpsMostrar() {
  const g = gpsLer(), el = id => document.getElementById(id);
  if (!g || !el('gps-km')) return;
  const seg = gpsSegundos(g), km = g.metros / 1000;
  el('gps-km').textContent = br(km, 2);
  el('gps-tempo').textContent = tempo(seg);
  el('gps-ritmo').textContent = km >= .05 ? tempo(Math.round(seg / km)) : '–';
  el('gps-sinal').textContent = sinalGps;
}
function cartaoGps() {
  const g = gpsLer();
  if (!g) return `<div class="card col"><h2>Corrida ou caminhada com GPS</h2><div class="mu pq">O app mede distância, tempo e ritmo e salva tudo sozinho ao finalizar. Use no celular, ao ar livre. Deixe o app aberto durante a atividade.</div><div class="lin iguais"><button class="btn c1" data-a="gpsIniciar" data-v="Leve">${icone('corrida')}Iniciar corrida</button><button class="btn sec" data-a="gpsIniciar" data-v="Caminhada">Iniciar caminhada</button></div></div>`;
  if (vigia === null) gpsLigar();
  setTimeout(gpsMostrar);
  return `<div class="card col"><div class="topo"><h2>${g.tipo === 'Caminhada' ? (g.inicio ? 'Caminhando' : 'Caminhada pausada') : (g.inicio ? 'Correndo' : 'Corrida pausada')}</h2><span class="tag" style="color:var(--${g.inicio ? 'c1' : 'c3'})">${g.inicio ? 'GPS ligado' : 'pausa'}</span></div>
    <div style="text-align:center"><div class="num" style="font-size:56px;color:var(--c1)" id="gps-km">0</div><div class="mu">km</div></div>
    <div class="lin iguais" style="text-align:center"><div><div class="num" id="gps-tempo">0:00</div><div class="mu pq">tempo</div></div><div><div class="num" id="gps-ritmo">–</div><div class="mu pq">ritmo (min/km)</div></div></div>
    <div class="mu pq" id="gps-sinal" style="text-align:center">${esc(sinalGps)}</div>
    <div class="lin iguais"><button class="btn sec" data-a="${g.inicio ? 'gpsPausar' : 'gpsRetomar'}">${g.inicio ? 'Pausar' : 'Retomar'}</button><button class="btn" data-a="gpsFinalizar">Finalizar e salvar</button></div>
    <button class="btn sec mini" data-a="gpsDescartar">Descartar</button></div>`;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && vigia !== null) manterTela(); });

/* ---------- importar corrida de arquivo GPX (Strava e outros) ---------- */
function lerGpx(texto) {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  let metros = 0, seg = 0, inicio = null;
  for (const trecho of doc.getElementsByTagName('trkseg')) {
    let antes = null;
    for (const p of trecho.getElementsByTagName('trkpt')) {
      const ponto = { lat: parseFloat(p.getAttribute('lat')), lon: parseFloat(p.getAttribute('lon')), t: Date.parse(p.getElementsByTagName('time')[0]?.textContent) };
      if (![ponto.lat, ponto.lon, ponto.t].every(isFinite)) continue;
      if (!inicio) inicio = ponto.t;
      if (antes) {
        const d = distancia(antes, ponto), dt = (ponto.t - antes.t) / 1000;
        if (dt > 0 && d / dt >= .5 && d / dt <= 12) { metros += d; seg += dt; } // conta só o tempo em movimento
      }
      antes = ponto;
    }
  }
  const caminhada = /walk|hik|caminh/i.test(doc.getElementsByTagName('type')[0]?.textContent || '');
  return metros >= 50 && seg > 0 ? { caminhada, data: iso(new Date(inicio)), km: Math.round(metros / 10) / 100, seg: Math.round(seg) } : null;
}
function importarCorrida(texto) {
  const c = lerGpx(texto);
  if (!c) return aviso('Não achei uma corrida nesse arquivo. No Strava, use “Exportar GPX”.');
  if (S.registros.some(x => x.tipo === 'corrida' && x.data === c.data && Math.abs(x.dados.km - c.km) < .02 && Math.abs(x.dados.seg - c.seg) < 5)) return aviso('Essa corrida já foi importada');
  abrir(`<h2>Confira a corrida importada</h2><form class="col" data-form="corrida">
    <label>Data<input type="date" name="data" value="${c.data}" max="${hoje()}" required></label>
    <div class="lin iguais"><label>Distância (km)<input name="km" inputmode="decimal" value="${String(c.km).replace('.', ',')}" required></label><label>Tempo em movimento<input name="tempo" value="${tempo(c.seg)}" required></label></div>
    <label>Tipo<select name="tipo"><option>Leve</option><option ${c.caminhada ? 'selected' : ''}>Caminhada</option><option>Tiro</option><option>Longão</option><option>Prova</option></select></label>
    <label>Observação<input name="obs" maxlength="120" value="Importada de arquivo GPX"></label><button class="btn">Salvar corrida</button></form>`);
}

/* ---------- atividade com cronômetro (funciona com a tela apagada) ---------- */
const ATIVIDADES = ['Bicicleta', 'Natação', 'Futebol', 'Funcional', 'Outra'];
let relogioCron = null;
const cronLer = () => Guarda.ler(chave('cron'));
const cronGravar = c => Guarda.gravar(chave('cron'), c);
function cronMostrar() {
  const c = cronLer(), el = document.getElementById('cron-tempo');
  if (!c || !el) { clearInterval(relogioCron); relogioCron = null; return; }
  el.textContent = tempo(Math.max(0, Math.floor((Date.now() - c.inicio) / 1000)));
}
function cartaoCron() {
  const c = cronLer();
  if (!c) return `<div class="card col"><h2>Outra atividade com cronômetro</h2><div class="mu pq">Para atividades sem distância. Aperte iniciar e finalizar: o app calcula o tempo e salva sozinho. Pode apagar a tela. Para caminhada e corrida, use o GPS acima.</div>
    <label>Atividade<select id="cron-atv">${ATIVIDADES.map(a => `<option>${a}</option>`).join('')}</select></label><button class="btn sec" data-a="cronIniciar">Iniciar cronômetro</button></div>`;
  if (!relogioCron) relogioCron = setInterval(cronMostrar, 1000);
  setTimeout(cronMostrar);
  return `<div class="card col"><div class="topo"><h2>${esc(c.atividade)} em andamento</h2><span class="tag" style="color:var(--c1)">cronômetro</span></div>
    <div style="text-align:center"><div class="num" style="font-size:48px;color:var(--c1)" id="cron-tempo">0:00</div><div class="mu pq">iniciado às ${new Date(c.inicio).toTimeString().slice(0, 5)}</div></div>
    <button class="btn" data-a="cronFinalizar">Finalizar e salvar</button><button class="btn sec mini" data-a="cronDescartar">Descartar</button></div>`;
}

TELAS.corrida = () => {
  const c = S.registros.filter(x => x.tipo === 'corrida');
  const maior = Math.max(0, ...c.map(x => x.dados.km)), melhor = c.filter(x => x.dados.km >= 1).map(x => x.dados.seg / x.dados.km).sort((a, b) => a - b)[0];
  const [v, rot] = semanas(c, x => x.dados.km);
  return topo('Corrida', 'Registrar atividade') + cartaoGps() + cartaoCron() + `<div class="card col"><h2>Importar do Strava</h2><div class="mu pq">Grave no Strava com a tela apagada. Depois, no site strava.com, abra a atividade, toque em ··· e em “Exportar GPX”.</div><label class="btn sec" style="flex-direction:row;color:var(--tx);font-size:14px">Escolher arquivo GPX<input type="file" data-arquivo="gpx" hidden></label></div><div class="duas"><form class="card col" data-form="corrida">
    <div class="lin iguais"><label>Distância (km)<input name="km" inputmode="decimal" placeholder="5,2" required></label><label>Tempo (min:seg)<input name="tempo" placeholder="31:12" required></label></div>
    <div class="lin iguais"><label>Tipo<select name="tipo"><option>Leve</option><option>Caminhada</option><option>Tiro</option><option>Longão</option><option>Prova</option></select></label><label>Data<input type="date" name="data" value="${hoje()}" max="${hoje()}" required></label></div>
    <label>Observação<input name="obs" maxlength="120"></label>
    <div class="topo"><span class="mu">Ritmo calculado</span><span class="num" style="color:var(--c1)" id="pace">– /km</span></div><button class="btn">Salvar corrida</button></form>
    <div class="col"><div class="grade"><div class="card"><div class="num" style="color:var(--c1)">${br(maior, 2)}</div><div class="mu pq">maior (km)</div></div><div class="card"><div class="num" style="color:var(--ac)">${melhor ? tempo(Math.round(melhor)) : '–'}</div><div class="mu pq">melhor ritmo</div></div><div class="card"><div class="num" style="color:var(--c3)">${br(v[v.length - 1])}</div><div class="mu pq">km na semana</div></div></div>
    <div class="card col"><h2>Km por semana</h2>${barras(v, rot)}</div></div></div>
    <div class="card"><h2>Suas corridas</h2>${c.slice(0, 20).map(x => linhaReg(x, true)).join('') || vazio('Nenhuma corrida ainda.')}</div>`;
};

TELAS.historico = () => {
  const a = S.mes.getFullYear(), m = S.mes.getMonth(), pref = iso(new Date(a, m, 1)).slice(0, 7), lista = S.registros.filter(x => x.data.startsWith(pref));
  const cel = Array(new Date(a, m, 1).getDay()).fill('<div></div>');
  for (let d = 1; d <= new Date(a, m + 1, 0).getDate(); d++) { const dia = `${pref}-${String(d).padStart(2, '0')}`, r = lista.find(x => x.data === dia); cel.push(`<span class="${r ? r.tipo[0] : ''} ${dia === hoje() ? 'hoje' : ''}">${d}</span>`); }
  return topo('Histórico', 'Todas as atividades') + `<div class="duas"><div class="card col"><div class="topo"><button class="btn sec mini" data-a="mes" data-d="-1" aria-label="Mês anterior">‹</button><h2>${S.mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2><button class="btn sec mini" data-a="mes" data-d="1" aria-label="Próximo mês">›</button></div>
    <div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<div class="mu pq">${x}</div>`).join('')}${cel.join('')}</div>
    <div class="lin pq mu"><span style="color:var(--c2)">■ Musculação</span><span style="color:var(--c1)">■ Corrida</span><span style="color:var(--c3)">■ Outras</span></div></div>
    <div class="card">${lista.map(x => linhaReg(x, true)).join('') || vazio('Sem atividades neste mês.')}</div></div>
    <div class="lin iguais"><button class="btn" data-a="outra">+ Outra atividade</button><button class="btn sec" data-a="resumo">Compartilhar resumo</button></div>`;
};

const METRICAS = [['peso', 'Peso', ' kg', 'ac'], ['gordura', 'Gordura', '%', 'c3'], ['musculo', 'Massa muscular', ' kg', 'c2'], ['agua', 'Água', '%', 'c1'], ['ossea', 'Massa óssea', ' kg'], ['gorduraVisceral', 'Gord. visceral', ''], ['imc', 'IMC', ''], ['tmb', 'TMB (kcal)', ''], ['idadeMetabolica', 'Idade metab.', '']];
TELAS.corpo = () => {
  const p = S.pesagens[0], d = p?.dados || {}, velha = p && (Date.now() - new Date(p.data + 'T12:00')) / 864e5 > 60;
  const ult = S.pesagens.slice(0, 8).reverse().filter(x => x.dados.peso);
  return topo('Meu corpo', p ? 'Pesagem de ' + dataBR(p.data) : 'Sua balança') +
    `<div class="lin iguais"><label class="btn" style="flex-direction:row;color:var(--on);font-size:13px">Foto ou print<input type="file" accept="image/*" data-arquivo="imagem" hidden></label><label class="btn sec" style="flex-direction:row;color:var(--tx);font-size:13px">Arquivo CSV<input type="file" accept=".csv,.txt,text/csv,text/plain" data-arquivo="csv" hidden></label><button class="btn sec mini" data-a="digitar">Digitar</button></div>
    <div class="mu pq">Só você vê seus dados de peso e alimentação dentro do app.</div>` +
    (p ? `<div class="grade">${METRICAS.map(([k, t, u, c]) => `<div class="card"><div class="num" style="font-size:17px;${c ? 'color:var(--' + c + ')' : ''}">${br(d[k], 2)}${d[k] != null ? u : ''}</div><div class="mu pq">${t}</div></div>`).join('')}</div>
      <div class="lin iguais"><a class="btn sec" href="#indicadores">Ver minha evolução</a><button class="btn sec" data-a="editarPesagem" data-id="${esc(p.id)}">Editar pesagem</button></div>` + (velha ? `<div class="card"><b style="color:var(--c3)">Pesagem antiga</b><div class="mu">Esta medição tem mais de 60 dias. Pese-se de novo antes de montar o treino.</div></div>` : '') +
      (ult.length > 1 ? `<div class="card col"><h2>Evolução do peso (kg)</h2>${barras(ult.map(x => x.dados.peso), ult.map(x => dataBR(x.data).slice(0, 5)))}</div>` : `<div class="card">${vazio('Com a próxima pesagem aparece o gráfico de evolução.')}</div>`)
      : `<div class="card">${vazio('Importe a imagem que o app da sua balança compartilha, ou digite os valores.')}</div>`) +
    proximaPesagem() + (p ? situacao(d) + metas(d) : '') +
    `<div class="lin iguais"><a class="btn" href="#montar">${icone('treino')}Montar treino</a><a class="btn c1" href="#dieta">${icone('dieta')}Alimentação</a></div>`;
};
// evolução: campo, nome, unidade, sentido bom (-1 cair, 1 subir) e variação mínima que conta
const EVOLUCAO = [['peso', 'Peso', 'kg', -1, .5], ['imc', 'IMC', '', -1, .2], ['gordura', 'Gordura corporal', '%', -1, .3], ['massaGorda', 'Massa gorda', 'kg', -1, .3], ['gorduraVisceral', 'Gordura visceral', '', -1, .5], ['subcutanea', 'Gordura subcutânea', '%', -1, .3], ['idadeMetabolica', 'Idade metabólica', 'anos', -1, 1], ['musculo', 'Massa muscular', 'kg', 1, .3], ['massaMagra', 'Massa livre de gordura', 'kg', 1, .3], ['taxaMuscular', 'Taxa muscular', '%', 1, .3], ['esqueletico', 'Músculo esquelético', '%', 1, .3], ['proteina', 'Proteína', '%', 1, .3], ['agua', 'Água corporal', '%', 1, .5]];
function comparar(atual, antes) {
  const r = { melhor: [], atencao: [], estavel: [] };
  for (const [k, nome, un, bom, min] of EVOLUCAO) {
    const a = antes[k], b = atual[k];
    if (a == null || b == null) continue;
    // com IMC abaixo de 18,5 perder peso não é melhora
    const sentido = (k === 'peso' || k === 'imc') && atual.imc < 18.5 ? 1 : bom, d = Math.round((b - a) * 10) / 10;
    r[Math.abs(d) < min ? 'estavel' : d * sentido > 0 ? 'melhor' : 'atencao'].push({ k, nome, un, a, b, d });
  }
  return r;
}
function focos(atual, c) {
  const ruim = k => c.atencao.some(x => x.k === k), f = [];
  if (atual.gordura != null && (ruim('gordura') || ruim('massaGorda') || ruim('gorduraVisceral') || atual.imc >= 25)) f.push(['Baixar a gordura', 'Some pelo menos 150 minutos de caminhada ou corrida leve por semana e siga o plano alimentar.']);
  if (ruim('musculo') || ruim('massaMagra') || ruim('taxaMuscular')) f.push(['Proteger o músculo', 'Faça musculação 3 vezes por semana e inclua proteína em todas as refeições.']);
  else if (c.melhor.some(x => x.k === 'musculo')) f.push(['Manter o músculo que ganhou', 'Continue na musculação enquanto a gordura baixa.']);
  if (ruim('agua')) f.push(['Beber mais água', 'Deixe uma garrafa por perto e beba ao longo do dia.']);
  if (atual.gorduraVisceral >= 10) f.push(['Conversar com um médico', 'A gordura visceral está alta. Vale uma avaliação antes de puxar a intensidade dos treinos.']);
  return f;
}
function metas(d) {
  if (!d.peso) return '';
  const meta = S.meta?.dados.peso, falta = meta ? d.peso - meta : 0, etapa = d.peso * .95;
  const linha = (t, sub, v) => `<div class="item"><div><b>${t}</b><div class="mu pq">${sub}</div></div><b style="color:var(--ac);white-space:nowrap">${br(v, 1)} kg</b></div>`;
  const ref = [d.imc ? `IMC 25 ≈ ${br(d.peso / d.imc * 24.9, 1)} kg` : '', d.pesoIdeal ? `peso ideal da balança ${br(d.pesoIdeal, 1)} kg` : ''].filter(Boolean).join(' · ');
  return `<div class="card col"><h2>Minha meta de peso</h2><div>` +
    (!meta ? vazio('Defina o peso em que você quer chegar.') : Math.abs(falta) < .5 ? linha('Meta alcançada', 'Parabéns!', meta)
      : linha('Quero chegar em', `faltam ${br(Math.abs(falta), 1)} kg · cerca de ${Math.ceil(Math.abs(falta) / .5)} semanas a 0,5 kg por semana`, meta) +
        (falta > 0 && etapa > meta ? linha('Próxima etapa', `faltam ${br(d.peso - etapa, 1)} kg (−5% do peso)`, etapa) : '')) +
    `</div>${ref ? `<div class="mu pq">Referências: ${ref}</div>` : ''}<button class="btn sec mini" data-a="metaPeso">${meta ? 'Alterar meta' : 'Definir minha meta'}</button></div>`;
}
// onde a pesagem mais recente está fora da faixa; recalcula a cada pesagem nova
function situacao(d) {
  const sexo = S.meta?.dados.sexo, meta = S.meta?.dados.peso, itens = [];
  const add = (nome, v, un, fora, alvo) => { if (v != null) itens.push({ nome, v, un, fora, alvo }); };
  if (meta) add('Peso', d.peso, ' kg', d.peso - meta >= .5, `meta ${br(meta, 1)} kg`);
  add('IMC', d.imc, '', d.imc >= 25 || d.imc < 18.5, 'faixa 18,5 a 24,9');
  if (sexo) add('Gordura corporal', d.gordura, '%', d.gordura > (sexo === 'm' ? 20 : 30), `até ${sexo === 'm' ? 20 : 30}%`);
  add('Gordura visceral', d.gorduraVisceral, '', d.gorduraVisceral >= 10, 'até 9');
  if (sexo) add('Água corporal', d.agua, '%', d.agua < (sexo === 'm' ? 50 : 45), `a partir de ${sexo === 'm' ? 50 : 45}%`);
  const linha = x => `<div class="item"><div><b>${x.nome}</b><div class="mu pq">${x.alvo}</div></div><b style="color:var(--${x.fora ? 'c3' : 'c1'});white-space:nowrap">${br(x.v, 1)}${x.un}</b></div>`;
  const fora = itens.filter(x => x.fora), dentro = itens.filter(x => !x.fora);
  return `<div class="card"><div class="topo"><h2 style="color:var(--c3)">Onde preciso melhorar hoje</h2><b style="color:var(--c3)">${fora.length}</b></div>${fora.map(linha).join('') || vazio('Tudo dentro da faixa nesta pesagem.')}` +
    (dentro.length ? `<h2 style="color:var(--c1);margin-top:14px">Já está bom</h2>${dentro.map(linha).join('')}` : '') +
    (sexo ? '' : `<div class="mu pq" style="margin:10px 0 6px">Para avaliar gordura e água, escolha:</div><div class="lin iguais"><button class="btn sec mini" data-a="sexo" data-v="m">Homem</button><button class="btn sec mini" data-a="sexo" data-v="f">Mulher</button></div>`) +
    `<div class="mu pq" style="margin-top:8px">Faixas gerais para adultos, apenas como referência.</div></div>`;
}
// pesagem mensal: mesmo dia do mês seguinte ao da última
function proximaPesagem() {
  const ultima = S.pesagens[0];
  if (!ultima) return '';
  const [a, m, d] = ultima.data.split('-').map(Number), prox = new Date(a, m, Math.min(d, new Date(a, m + 1, 0).getDate()), 12);
  const agora = new Date(); agora.setHours(12, 0, 0, 0);
  const falta = Math.round((prox - agora) / 864e5), cor = falta > 0 ? 'ac' : 'c3';
  const quando = falta > 1 ? `faltam ${falta} dias` : falta === 1 ? 'é amanhã' : falta === 0 ? 'é hoje' : `atrasada há ${-falta} dia${falta < -1 ? 's' : ''}`;
  const dia = iso(prox).replace(/-/g, '');
  const agenda = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Pesagem no Ritmo') + `&dates=${dia}T090000Z/${dia}T091500Z&recur=` + encodeURIComponent('RRULE:FREQ=MONTHLY') + '&details=' + encodeURIComponent('Pese-se em jejum e importe o relatório no app: ' + location.origin);
  return `<div class="card col"${falta <= 0 ? ' style="border-color:var(--c3)"' : ''}><div class="topo"><div><div class="mu pq">Próxima pesagem</div><h2>${dataBR(iso(prox))}</h2></div><b style="color:var(--${cor});text-align:right">${quando}</b></div><a class="btn sec mini" href="${esc(agenda)}" target="_blank" rel="noopener">Lembrar na Google Agenda</a></div>`;
}
function constancia() {
  const ini = new Date(); ini.setDate(ini.getDate() - 27);
  const r = S.registros.filter(x => x.data >= iso(ini)), dias = new Set(r.map(x => x.data)).size, meta = S.user.meta * 4;
  return `<div class="card col"><h2>Constância nas últimas 4 semanas</h2><div class="grade"><div><div class="num" style="color:var(--ac)">${dias}/${meta}</div><div class="mu pq">dias ativos</div></div><div><div class="num" style="color:var(--c2)">${r.filter(x => x.tipo === 'musculacao').length}</div><div class="mu pq">musculação</div></div><div><div class="num" style="color:var(--c1)">${br(r.filter(x => x.tipo === 'corrida').reduce((a, x) => a + x.dados.km, 0))}</div><div class="mu pq">km corridos</div></div></div></div>`;
}
function evolucao() {
  const [atual, anterior] = S.pesagens;
  if (!atual) return '';
  if (!anterior) return situacao(atual.dados) + metas(atual.dados) + constancia() + `<div class="card">${vazio('Com a segunda pesagem aparece onde você melhorou e onde precisa melhorar.')}</div>`;
  const primeira = S.pesagens[S.pesagens.length - 1], desde = S.desdeInicio ? primeira : anterior, c = comparar(atual.dados, desde.dados);
  // antes e agora em colunas; primeiro o que precisa melhorar
  const curta = x => dataBR(x).slice(0, 5) + '/' + x.slice(2, 4);
  const linhas = (t, cor, itens) => itens.length ? `<tr class="grupo"><th colspan="4" style="color:var(--${cor})">${t} (${itens.length})</th></tr>` + itens.map(x => `<tr><th scope="row">${x.nome}${x.un ? ` <span class="mu">${x.un}</span>` : ''}</th><td class="mu">${br(x.a, 1)}</td><td><b>${br(x.b, 1)}</b></td><td style="color:var(--${cor})"><b>${x.d > 0 ? '▲' : '▼'} ${br(Math.abs(x.d), 1)}</b></td></tr>`).join('') : '';
  const tabela = `<div class="card"><table class="comparativo"><thead><tr><th>Indicador</th><th>${curta(desde.data)}</th><th>${curta(atual.data)}</th><th>Mudou</th></tr></thead><tbody>${linhas('Precisa melhorar', 'c3', c.atencao)}${linhas('Melhorou', 'c1', c.melhor)}</tbody></table></div>`;
  return (S.pesagens.length > 2 ? `<div class="lin iguais"><button class="btn sec mini ${S.desdeInicio ? '' : 'on'}" data-a="desde" data-v="">Desde a anterior</button><button class="btn sec mini ${S.desdeInicio ? 'on' : ''}" data-a="desde" data-v="1">Desde o início</button></div>` : '') +
    situacao(atual.dados) + `<div class="mu pq">Comparando ${dataBR(atual.data)} com ${dataBR(desde.data)}</div>
    ${tabela}` +
    (c.estavel.length ? `<div class="mu pq">Sem mudança relevante: ${c.estavel.map(x => x.nome.toLowerCase()).join(', ')}.</div>` : '') +
    `<div class="card"><h2>Onde focar agora</h2>${focos(atual.dados, c).map(([t, d], i) => `<div class="item"><div><b>${i + 1}. ${t}</b><div class="mu pq">${d}</div></div></div>`).join('')}</div>
    <div class="duas">${metas(atual.dados)}${constancia()}</div>`;
}
TELAS.indicadores = () => topo('Minha evolução', 'Indicadores') + evolucao() + `<h2>Todas as pesagens</h2>` + (S.pesagens.map((p, n) => `<details class="card"><summary><b>${dataBR(p.data)}</b> · ${br(p.dados.peso, 2)} kg</summary>
    ${CAMPOS.map(([k, t, u]) => p.dados[k] != null ? `<div class="item"><div class="mu">${t}</div><b>${br(p.dados[k], 2)} ${u}</b></div>` : '').join('')}
    ${TEXTOS.map(([k, t]) => p.dados[k] ? `<div class="item"><div class="mu">${t} (como veio da balança)</div><b>${esc(p.dados[k])}</b></div>` : '').join('')}
    <div class="lin iguais"><button class="btn mini" data-a="editarPesagem" data-id="${esc(p.id)}">Editar pesagem</button><button class="btn sec mini" data-a="apagar" data-id="${esc(p.id)}">Excluir pesagem</button></div></details>`).join('') || vazio('Nenhuma pesagem.')) +
  `<p class="mu pq">Balanças de bioimpedância dão estimativas. Referência da OMS para IMC: 18,5 a 24,9 peso normal; 25 a 29,9 sobrepeso; 30 ou mais obesidade.</p><a class="btn sec" href="#corpo">Voltar</a>`;

const escolha = (titulo, campo, lista) => `<div><div class="mu pq">${titulo}</div><div class="lin iguais">${lista.map(x => `<button class="btn sec mini ${S.opcoes[campo] === x ? 'on' : ''}" aria-pressed="${S.opcoes[campo] === x}" data-a="opcao" data-c="${campo}" data-v="${x}">${x}</button>`).join('')}</div></div>`;
TELAS.montar = () => {
  const s = S.sugestao;
  return topo('Montar treino', S.pesagens[0] ? `Usando a pesagem de ${dataBR(S.pesagens[0].data)}` : 'Sem pesagem registrada') +
    escolha('Objetivo', 'objetivo', OBJETIVOS) + escolha('Nível', 'nivel', ['Iniciante', 'Médio', 'Avançado']) + escolha('Dias de musculação por semana', 'dias', [2, 3, 4, 5]) +
    `<label>Dores, lesões ou restrições (opcional)<input id="restr" value="${esc(S.opcoes.restricoes)}" placeholder="Ex.: dor no joelho"></label>
    <button class="btn" data-a="gerar">Gerar treino</button>` +
    (s ? `<div class="duas">${s.fichas.map((f, i) => `<div class="card"><h2>Dia ${i + 1} · ${esc(f.nome)}</h2>${f.exercicios.map(e => `<div class="item"><div>${esc(e.nome)}</div><span class="mu pq">${e.series} × ${e.reps}</span></div>`).join('')}</div>`).join('')}
      <div class="card"><h2>Cardio na semana</h2>${s.cardio.map(c => `<div class="item"><div>${c}</div></div>`).join('')}</div></div>
      ${s.avisos.map(a => `<div class="card">${esc(a)}</div>`).join('')}<button class="btn" data-a="usarSugestao">Salvar como minhas fichas</button>` : '') +
    `<p class="mu pq">Sugestão automática por regras. Não substitui um profissional de educação física, principalmente com dor, lesão ou problema de saúde.</p>`;
};

TELAS.dieta = () => {
  const p = planoDados(), peso = S.pesagens[0]?.dados.peso, tmb = S.pesagens[0]?.dados.tmb, feitos = p.feitos[hoje()] || [], copos = p.agua[hoje()] || 0;
  const meta = peso ? peso * 35 / 1000 : 2;
  return topo('Plano alimentar', S.plano ? 'Seu cardápio' : 'Exemplo · edite do seu jeito') +
    `<div class="grade"><div class="card"><div class="num" style="color:var(--ac)">${br(p.refeicoes.reduce((a, r) => a + (+r.kcal || 0), 0), 0)}</div><div class="mu pq">kcal no plano</div></div><div class="card"><div class="num">${tmb ? br(tmb * p.fator, 0) : '–'}</div><div class="mu pq">gasto estimado</div></div><div class="card"><div class="num" style="color:var(--c1)">${br(copos * .25, 2)} / ${br(meta)} L</div><div class="mu pq">água hoje</div></div></div>
    <div class="lin iguais"><button class="btn c1" data-a="agua" data-d="1">+ 1 copo (250 ml)</button><button class="btn sec" data-a="agua" data-d="-1">Desfazer copo</button></div>
    <label>Seu nível de atividade (para o gasto estimado)<select data-fator>${[[1.2, 'Pouco ativo'], [1.375, 'Leve'], [1.55, 'Moderado'], [1.725, 'Intenso']].map(([v, t]) => `<option value="${v}" ${p.fator == v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <div class="duas">${p.refeicoes.map((r, i) => `<div class="card lin" style="flex-wrap:nowrap"><div class="cresce"><div class="topo"><h2>${esc(r.nome)}</h2><b class="pq" style="color:var(--ac)">≈ ${br(r.kcal, 0)} kcal</b></div><div class="mu">${esc(S.troca && r.troca ? r.troca : r.itens)}</div><button class="btn sec mini" data-a="refeicao" data-i="${i}">Editar</button></div><button class="ok" data-a="comi" data-i="${i}" aria-pressed="${feitos.includes(i)}" aria-label="${esc(r.nome)} feita">✓</button></div>`).join('')}</div>
    <div class="lin iguais"><button class="btn" data-a="trocas">${S.troca ? 'Voltar ao principal' : 'Ver trocas'}</button><button class="btn sec" data-a="refeicao" data-i="-1">+ Refeição</button></div>
    <p class="mu pq">Calorias aproximadas. Para emagrecer ou ganhar massa, acerte as quantidades com um nutricionista.</p>`;
};

TELAS.pessoas = () => topo('Pessoas', 'Área do administrador') + `<div class="duas"><form class="card col" data-form="convidar"><h2>Cadastrar pessoa</h2><label>Nome<input name="nome" required maxlength="80"></label><label>E-mail<input name="email" type="email" required></label><label>Perfil<select name="papel"><option value="membro">Aluno / atleta</option><option value="admin">Administrador</option></select></label><button class="btn">Cadastrar e gerar convite</button></form>
  <div class="card">${S.pessoas.map(p => `<div class="item"><div><b>${esc(p.nome)}</b><div class="mu pq">${esc(p.email)} · ${p.papel === 'admin' ? 'Administrador' : 'Aluno'}</div>${p.id === S.user.id ? '' : `<div class="lin">${p.codigo ? `<button class="btn mini" data-a="convite" data-id="${esc(p.id)}">Enviar convite</button>` : ''}<button class="btn sec mini" data-a="ver" data-id="${esc(p.id)}">Treinos</button><button class="btn sec mini" data-a="mais" data-id="${esc(p.id)}">Opções</button></div>`}</div><span class="tag" style="color:var(--${!p.ativo ? 'c3' : p.pendente ? 'ac' : 'c1'})">${!p.ativo ? 'Bloqueado' : p.pendente ? 'Pendente' : 'Ativo'}</span></div>`).join('')}</div></div>
  <p class="mu pq">Você vê os treinos e pode criar fichas para as pessoas. Peso e alimentação delas não aparecem para você no app.</p>`;

TELAS.conta = () => topo('Cores e conta', S.user.email) +
  `<div class="card col"><h2>Cor do app</h2><div class="grade">${[['dourado', 'Grafite e dourado'], ['cinema', 'Preto e vermelho'], ['limao', 'Azul e limão'], ['laranja', 'Azul e laranja'], ['turquesa', 'Azul e turquesa'], ['rosa', 'Roxo e rosa'], ['claro', 'Claro']].map(([k, t]) => `<button class="btn sec mini ${document.documentElement.dataset.tema === k ? 'on' : ''}" data-a="tema" data-v="${k}">${t}</button>`).join('')}</div></div>
  <div class="duas"><form class="card col" data-form="perfil"><h2>Seus dados</h2><label>Nome<input name="nome" value="${esc(S.user.nome)}" required></label><label>Meta de dias ativos por semana<input name="meta" type="number" min="1" max="7" value="${S.user.meta}"></label><button class="btn">Salvar</button></form>
  <form class="card col" data-form="senha"><h2>Trocar senha</h2><label>Senha atual<input name="atual" type="password" required autocomplete="current-password"></label><label>Nova senha (mínimo 8)<input name="nova" type="password" required minlength="8" autocomplete="new-password"></label><button class="btn sec">Trocar senha</button></form></div>
  <div class="card col"><h2>Instalar no celular ou computador</h2>${instalar ? '<button class="btn" data-a="instalar">Instalar agora</button>' : ''}<div class="mu">Android ou computador: no Chrome, menu ⋮ e “Instalar app”.<br>iPhone: no Safari, botão Compartilhar e “Adicionar à Tela de Início”.</div></div>
  <div class="card col"><h2>Cópia de segurança</h2><div class="mu">Baixa um arquivo com seus treinos, corridas, fichas, pesagens e alimentação. Último backup: ${(() => { const d = Guarda.ler(chave('backup')); return d ? dataBR(d) : 'nunca'; })()}.</div><button class="btn sec" data-a="backup">Baixar backup agora</button></div>
  <button class="btn sec" data-a="compartilhar">Compartilhar o app</button><button class="btn sec" data-a="sair">Sair</button>`;

function telaEntrada() {
  const m = S.precisaAdmin ? 'admin' : S.entrada;
  const cod = (location.hash.match(/^#convite-([A-Z0-9-]+)/i) || [])[1] || '';
  const campos = {
    admin: `<h2>Criar a conta do administrador</h2><label>Seu nome<input name="nome" required></label><label>E-mail<input name="email" type="email" required autocomplete="username"></label>${DEMO ? '' : '<label>Código de administrador (ADMIN_CODIGO da Vercel)<input name="codigo" required></label>'}<label>Crie uma senha (mínimo 8)<input name="senha" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn">Criar conta</button>`,
    entrar: `<label>E-mail<input name="email" type="email" required autocomplete="username"></label><label>Senha<input name="senha" type="password" required autocomplete="current-password"></label><button class="btn">Entrar</button><button type="button" class="btn sec" data-a="entrada" data-v="convite">Tenho um código de convite</button>`,
    convite: `<h2>Primeiro acesso</h2><label>E-mail cadastrado<input name="email" type="email" required autocomplete="username"></label><label>Código do convite<input name="codigo" required value="${esc(cod)}"></label><label>Crie sua senha (mínimo 8)<input name="senha" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn">Ativar meu acesso</button><button type="button" class="btn sec" data-a="entrada" data-v="entrar">Já tenho senha</button>`
  }[m];
  $('#app').innerHTML = `<div class="entrada"><img class="logo" src="icone-192.png" alt=""><h1 style="font-size:36px">Ritmo</h1><div class="mu">Musculação, corrida e todas as suas atividades em um só lugar.</div>
    <form class="col" data-form="${m}">${campos}</form>${DEMO ? `<p class="mu pq">Versão de teste: os dados ficam só neste aparelho.</p>${m === 'admin' ? '<button class="btn sec" data-a="exemplo">Ver com dados de exemplo</button>' : ''}` : ''}</div>`;
}

function desenhar() {
  tema(); fechar();
  if (!S.user) return telaEntrada();
  let r = location.hash.slice(1);
  if (!TELAS[r] || (r === 'pessoas' && S.user.papel !== 'admin')) r = 'inicio';
  const itens = [['inicio', 'Início'], ['treino', 'Treino'], ['corrida', 'Corrida'], ['historico', 'Histórico'], ['corpo', 'Corpo'], ['dieta', 'Alimentação', 'so-largo'], ['pessoas', 'Pessoas']].filter(i => i[0] !== 'pessoas' || S.user.papel === 'admin');
  const pai = { treinar: 'treino', montar: 'corpo', indicadores: 'corpo', dieta: 'corpo' };
  $('#app').innerHTML = `<nav><div class="marca">Ritmo</div>${itens.map(([k, t, c]) => `<a href="#${k}" class="${c || ''}" ${k === r || (pai[r] === k && !(r === 'dieta' && innerWidth >= 900)) ? 'aria-current="page"' : ''}>${icone(k)}<span>${t}</span></a>`).join('')}</nav><main>${TELAS[r]()}</main>`;
}
async function ir() {
  if (S.user && location.hash === '#pessoas' && S.user.papel === 'admin') S.pessoas = (await api('pessoas')).pessoas;
  desenhar(); scrollTo(0, 0);
}
const atualizar = async () => { await carregar(); desenhar(); };

/* ---------- compartilhar ---------- */
const linkApp = () => location.origin + location.pathname;
function partilha(titulo, texto) {
  S.texto = texto;
  abrir(`<h2>${esc(titulo)}</h2><textarea rows="6" readonly>${esc(texto)}</textarea><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texto)}">Enviar no WhatsApp</a><button class="btn sec" data-a="copiar">Copiar texto</button>`);
}

/* ---------- vídeo ---------- */
const youtube = u => (/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(u || '') || [])[1];
function verVideo(nome, link) {
  const id = youtube(link), dica = EXERCICIOS.find(e => e.nome === nome)?.dica;
  const busca = 'https://www.youtube.com/results?search_query=' + encodeURIComponent('como fazer ' + nome + ' execução correta');
  abrir(`<h2>${esc(nome)}</h2>${id && window.top === window ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Vídeo de ${esc(nome)}" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>` : ''}
    <a class="btn" target="_blank" rel="noopener" href="${id ? 'https://www.youtube.com/watch?v=' + id : busca}">▶ ${id ? 'Abrir no YouTube' : 'Ver vídeos no YouTube'}</a>${dica ? `<div>${esc(dica)}</div>` : ''}
    <div class="mu pq">Para fixar um vídeo específico neste exercício, edite a ficha e cole o link do YouTube.</div>`);
}

/* ---------- fichas, refeições, pesagem ---------- */
const linhaEx = e => `<div class="card col" data-ex><div class="lin" style="flex-wrap:nowrap"><div class="cresce"><input list="lista-ex" aria-label="Exercício" data-c="nome" value="${esc(e.nome)}" placeholder="Exercício"></div><button type="button" class="x" data-a="tirarEx" aria-label="Remover exercício">✕</button></div><div class="lin iguais"><label>Séries<input data-c="series" inputmode="numeric" value="${esc(e.series)}"></label><label>Reps<input data-c="reps" value="${esc(e.reps)}"></label><label>Carga kg<input data-c="carga" inputmode="decimal" value="${esc(e.carga)}"></label></div><input data-c="video" aria-label="Link do vídeo no YouTube" value="${esc(e.video)}" placeholder="Link do YouTube (opcional)"></div>`;
function editarFicha(id, userId) {
  const f = (userId ? S.fichasDe : S.fichas).find(x => x.id === id);
  const d = f?.dados || { nome: '', exercicios: [{ nome: '', series: 3, reps: '12', carga: '', video: '' }] };
  S.editando = { id: f?.id, user_id: userId };
  abrir(`<h2>${f ? 'Editar ficha' : 'Nova ficha'}</h2><form class="col" data-form="ficha"><label>Nome da ficha<input name="nome" required value="${esc(d.nome)}"></label><div class="col" id="exs">${d.exercicios.map(linhaEx).join('')}</div><button type="button" class="btn sec" data-a="maisEx">+ Exercício</button><button class="btn">Salvar ficha</button></form><datalist id="lista-ex">${EXERCICIOS.map(e => `<option value="${e.nome}">`).join('')}</datalist>`);
}
function formPesagem(v, origem, id = '') {
  abrir(`<h2>${origem}</h2><form class="col" data-form="pesagem"><input type="hidden" name="id" value="${esc(id)}"><label>Data da pesagem<input type="date" name="data" required value="${esc(v.data || hoje())}" max="${hoje()}"></label><div class="grade">${CAMPOS.map(([k, t, u, a, b]) => `<label>${t}${u ? ' (' + u + ')' : ''}<input name="${k}" inputmode="decimal" value="${v[k] != null ? String(v[k]).replace('.', ',') : ''}" data-min="${a}" data-max="${b}"></label>`).join('')}</div>${TEXTOS.map(([k, t]) => `<label>${t}<input name="${k}" value="${esc(v[k] || '')}" maxlength="30"></label>`).join('')}<button class="btn">Conferi, salvar</button></form>`);
}
const carregarScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
// cada tamanho de imagem erra em linhas diferentes: lê três vezes e fica com o valor mais repetido
function juntarLeituras(leituras) {
  const out = {};
  for (const k of new Set(leituras.flatMap(Object.keys))) {
    const vs = leituras.map(l => l[k]).filter(v => v !== undefined);
    out[k] = vs.reduce((m, v) => vs.filter(x => x === v).length > vs.filter(x => x === m).length ? v : m);
  }
  return out;
}
function prepararImagem(img, largura) { // amplia e passa para tons de cinza
  const k = Math.min(4, Math.max(1, largura / img.width)), c = document.createElement('canvas');
  c.width = img.width * k; c.height = img.height * k;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, c.width, c.height), q = px.data;
  for (let i = 0; i < q.length; i += 4) q[i] = q[i + 1] = q[i + 2] = q[i] * .299 + q[i + 1] * .587 + q[i + 2] * .114;
  g.putImageData(px, 0, 0);
  return c;
}
async function lerImagem(arquivo) {
  if (window.RITMO.semLeitura) return formPesagem({}, 'A leitura de imagem funciona no app publicado. Aqui, digite os valores');
  abrir('<h2>Lendo a imagem…</h2><p class="mu" id="passo">Na primeira vez pode levar um minuto. A imagem não sai do seu aparelho.</p>');
  try {
    if (!window.Tesseract) await carregarScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
    const img = await createImageBitmap(arquivo);
    const w = await Tesseract.createWorker('por');
    await w.setParameters({ tessedit_pageseg_mode: '6' });
    const leituras = [], larguras = [1600, 1200, 2000];
    let cabecalho = '';
    for (const [n, largura] of larguras.entries()) {
      const p = document.getElementById('passo');
      if (p) p.textContent = `Leitura ${n + 1} de ${larguras.length}. A imagem não sai do seu aparelho.`;
      const c = prepararImagem(img, largura);
      if (!n) { // o topo, com a data, é lido à parte
        const t = document.createElement('canvas'); t.width = c.width; t.height = Math.round(Math.min(c.height, c.width * .28));
        t.getContext('2d').drawImage(c, 0, 0);
        cabecalho = (await w.recognize(t)).data.text;
      }
      const { data } = await w.recognize(c);
      leituras.push(lerPesagem(data.text));
    }
    await w.terminate();
    const v = juntarLeituras(leituras);
    const d = /(\d{2})\/(\d{2})\/(20\d{2})/.exec(cabecalho);
    if (d && !v.data) v.data = `${d[3]}-${d[2]}-${d[1]}`;
    const faltam = CAMPOS.filter(x => v[x[0]] == null).map(x => x[1]), n = CAMPOS.length - faltam.length;
    formPesagem(v, !n ? 'Não consegui ler. Digite os valores' : faltam.length ? `Li ${n} valores. Complete: ${faltam.join(', ')}` : `Li os ${n} valores. Confira antes de salvar`);
  } catch (e) { console.error(e); formPesagem({}, 'A leitura de imagem não funcionou aqui. Digite os valores'); }
}

/* ---------- ações ---------- */
const treinoAtual = () => Guarda.ler(chave('treino'));
const gravarTreino = t => Guarda.gravar(chave('treino'), t);
function descansar(s) {
  clearInterval(cronometro); let fim = Date.now() + s * 1000; S.fim = fim;
  const tic = () => { const r = Math.ceil((S.fim - Date.now()) / 1000), c = $('#descanso'); if (!c) return clearInterval(cronometro); if (r <= 0) { c.hidden = true; clearInterval(cronometro); navigator.vibrate?.(300); return; } c.hidden = false; $('#seg').textContent = tempo(r); };
  tic(); cronometro = setInterval(tic, 500);
}
const ACOES = {
  fechar, sim: async () => { const f = S.sim; fechar(); await f(); },
  entrada: b => { S.entrada = b.dataset.v; telaEntrada(); },
  exemplo: async () => { await criarExemplo(); await entrou(); },
  cronIniciar: () => { cronGravar({ atividade: document.getElementById('cron-atv')?.value || 'Outra', inicio: Date.now(), data: hoje() }); desenhar(); },
  cronDescartar: () => confirmar('Descartar esta atividade?', () => { cronGravar(null); desenhar(); }),
  cronFinalizar: async () => {
    const c = cronLer(), min = Math.round((Date.now() - c.inicio) / 60000);
    if (min < 1) return aviso('Menos de 1 minuto. Continue ou descarte.');
    await registrar('outro', c.data, { atividade: c.atividade, min: Math.min(480, min), km: 0, obs: 'Registrada pelo cronômetro' });
    cronGravar(null); await atualizar(); aviso(`${c.atividade} salva: ${min} min`);
  },
  gpsIniciar: b => { gpsGravar({ tipo: b.dataset.v || 'Leve', data: hoje(), acum: 0, inicio: Date.now(), metros: 0, ultimo: null }); gpsLigar(); desenhar(); },
  gpsPausar: () => { const g = gpsLer(); g.acum += Date.now() - g.inicio; g.inicio = null; g.ultimo = null; gpsGravar(g); desenhar(); },
  gpsRetomar: () => { const g = gpsLer(); g.inicio = Date.now(); g.ultimo = null; gpsGravar(g); desenhar(); },
  gpsDescartar: () => confirmar('Descartar esta atividade?', () => { gpsGravar(null); gpsDesligar(); desenhar(); }),
  gpsFinalizar: async () => {
    const g = gpsLer(), seg = gpsSegundos(g), km = Math.round(g.metros / 10) / 100;
    const tipo = g.tipo || 'Leve', nome = tipo === 'Caminhada' ? 'Caminhada' : 'Corrida';
    if (!seg) return aviso('Nada para salvar ainda. Continue ou descarte.');
    if (km < .05) { // o GPS não captou distância (tela apagada o tempo todo, sinal fraco, computador): não perde o tempo
      if (seg < 60) return aviso('Menos de 1 minuto. Continue ou descarte.');
      await registrar('outro', g.data, { atividade: nome, min: Math.min(480, Math.round(seg / 60)), km: 0, obs: 'O GPS não captou a distância. Só o tempo foi salvo.' });
      gpsGravar(null); gpsDesligar(); await atualizar(); return aviso(`${nome} salva só com o tempo (${tempo(seg)}): o GPS não captou distância`);
    }
    await registrar('corrida', g.data, { km, seg, tipo, obs: 'Registrada pelo GPS' });
    gpsGravar(null); gpsDesligar(); await atualizar(); aviso(`${tipo === 'Caminhada' ? 'Caminhada salva' : 'Corrida salva'}: ${br(km, 2)} km em ${tempo(seg)}`);
  },
  sair: async () => { gpsDesligar(); await api('sair'); S.user = null; S.registros = []; S.fichas = []; S.pesagens = []; S.plano = null; S.meta = null; S.sugestao = null; location.hash = ''; desenhar(); },
  tema: b => { Guarda.gravar(chave('tema'), b.dataset.v); desenhar(); },
  instalar: async () => { instalar.prompt(); instalar = null; },
  compartilhar: () => partilha('Compartilhar o app', `Conheça o Ritmo, meu app de treinos: ${linkApp()}\nO acesso é por convite: me passe seu e-mail que eu cadastro.`),
  copiar: async () => { try { await navigator.clipboard.writeText(S.texto); aviso('Texto copiado'); } catch { $('#modal textarea').select(); aviso('Selecionei o texto: copie manualmente'); } },
  apagar: b => confirmar('Excluir este item?', async () => { await api('excluir', { id: b.dataset.id }); await atualizar(); }),
  mes: b => { S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() + +b.dataset.d, 1); desenhar(); },
  resumo: () => { const m = hoje().slice(0, 7), l = S.registros.filter(x => x.data.startsWith(m)); partilha('Resumo do mês', `Meu mês no Ritmo 💪\nTreinos de musculação: ${l.filter(x => x.tipo === 'musculacao').length}\nCorridas: ${l.filter(x => x.tipo === 'corrida').length} (${br(l.reduce((a, x) => a + (x.tipo === 'corrida' ? x.dados.km : 0), 0))} km)\nOutras atividades: ${l.filter(x => x.tipo === 'outro').length}`); },
  outra: () => abrir(`<h2>Outra atividade</h2><form class="col" data-form="outra"><label>Atividade<select name="atividade"><option>Caminhada</option><option>Bicicleta</option><option>Natação</option><option>Futebol</option><option>Funcional</option><option>Outra</option></select></label><div class="lin iguais"><label>Duração (min)<input name="min" inputmode="numeric" required></label><label>Distância (km)<input name="km" inputmode="decimal"></label></div><label>Data<input type="date" name="data" value="${hoje()}" max="${hoje()}" required></label><label>Observação<input name="obs" maxlength="120"></label><button class="btn">Salvar</button></form>`),
  ficha: b => editarFicha(b.dataset.id, b.dataset.u),
  maisEx: () => $('#exs').insertAdjacentHTML('beforeend', linhaEx({ nome: '', series: 3, reps: '12', carga: '', video: '' })),
  tirarEx: b => b.closest('[data-ex]').remove(),
  video: b => { const e = b.dataset.t ? treinoAtual().exercicios[b.dataset.i] : S.fichas.find(f => f.id === b.dataset.f).dados.exercicios[b.dataset.i]; verVideo(e.nome, e.video); },
  iniciar: b => {
    const f = S.fichas.find(x => x.id === b.dataset.id).dados;
    const comeca = () => {
      const ultimo = n => { for (const r of S.registros) { const e = r.tipo === 'musculacao' && r.dados.exercicios.find(x => x.nome === n); if (e) return e; } return null; };
      // bateu todas as repetições da ficha com a mesma carga? então sugere subir um pouco
      const sugestao = (e, ult) => {
        if (!ult) return { u: '', passo: 0 };
        const u = Math.max(...ult.series.map(s => num(s.kg) || 0)) || '', alvo = Math.max(...(String(e.reps).match(/\d+/g) || [0]).map(Number));
        const bateu = u && alvo && ult.series.length >= Math.min(12, parseInt(e.series) || 3) && ult.series.every(s => (num(s.reps) || 0) >= alvo && (num(s.kg) || 0) === u);
        return { u, passo: bateu ? (u >= 40 ? 2.5 : u >= 10 ? 2 : 1) : 0 };
      };
      gravarTreino({ nome: f.nome, inicio: Date.now(), exercicios: f.exercicios.map(e => { const { u, passo } = sugestao(e, ultimo(e.nome)), kg = e.carga || (passo ? u + passo : u); return { nome: e.nome, video: e.video, ultima: u, sobe: e.carga ? 0 : passo, series: Array.from({ length: Math.min(12, parseInt(e.series) || 3) }, () => ({ reps: parseInt(e.reps) || '', kg, ok: false })) }; }) });
      location.hash === '#treinar' ? desenhar() : location.hash = 'treinar';
    };
    treinoAtual() ? confirmar('Há um treino em andamento. Substituir?', comeca) : comeca();
  },
  serie: b => { const t = treinoAtual(), s = t.exercicios[b.dataset.i].series[b.dataset.j]; s.ok = !s.ok; gravarTreino(t); b.setAttribute('aria-pressed', s.ok); if (s.ok) { const ex = t.exercicios, ultima = +b.dataset.i === ex.length - 1 && +b.dataset.j === ex[ex.length - 1].series.length - 1, r = num(s.reps) || 10; if (!ultima) descansar(r <= 6 ? 120 : r <= 12 ? 75 : 60); } },
  maisSerie: b => { const t = treinoAtual(), l = t.exercicios[b.dataset.i].series; l.push({ ...l[l.length - 1], ok: false }); gravarTreino(t); const y = scrollY; desenhar(); scrollTo(0, y); },
  mais15: () => S.fim += 15000,
  pular: () => { clearInterval(cronometro); $('#descanso').hidden = true; },
  descartar: () => confirmar('Descartar este treino?', () => { gravarTreino(null); location.hash = 'treino'; }),
  cardioIniciar: b => { const t = treinoAtual(); t.cardio = { atividade: b.dataset.v, inicio: Date.now() }; gravarTreino(t); desenhar(); },
  cardioParar: () => { const t = treinoAtual(); t.cardio.fim = Date.now(); gravarTreino(t); desenhar(); },
  cardioRemover: () => { const t = treinoAtual(); delete t.cardio; gravarTreino(t); desenhar(); },
  finalizar: async () => {
    const t = treinoAtual(), feitos = t.exercicios.map(e => ({ nome: e.nome, series: e.series.filter(s => s.ok) })).filter(e => e.series.length);
    const c = t.cardio, cardioMin = c ? Math.round(((c.fim || Date.now()) - c.inicio) / 60000) : 0;
    if (!feitos.length && cardioMin < 1) return aviso('Marque pelo menos uma série feita (✓) ou faça um cardio');
    if (feitos.length) await registrar('musculacao', hoje(), { nome: t.nome, duracao_min: Math.min(300, Math.max(1, Math.round((Date.now() - t.inicio) / 60000))), exercicios: feitos });
    if (cardioMin >= 1) await registrar('outro', hoje(), { atividade: c.atividade, min: Math.min(480, cardioMin), km: 0, obs: 'Cardio do treino' });
    gravarTreino(null); await carregar(); location.hash = 'inicio'; aviso(cardioMin >= 1 ? `Treino e ${c.atividade.toLowerCase()} salvos (${cardioMin} min). Bom trabalho!` : 'Treino salvo. Bom trabalho!');
  },
  backup: () => {
    const dados = { app: 'Ritmo', gerado: new Date().toISOString(), usuario: S.user.nome, registros: S.registros.map(({ tipo, ...x }) => x), fichas: S.fichas, pesagens: S.pesagens, plano: S.plano, meta: S.meta };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }));
    a.download = `ritmo-backup-${hoje()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    Guarda.gravar(chave('backup'), hoje()); aviso('Backup baixado'); desenhar();
  },
  digitar: () => formPesagem({}, 'Digitar pesagem'),
  sexo: async b => { await salvar('planos', { id: S.meta?.id, data: hoje(), dados: { ...S.meta?.dados, tipo: 'meta', sexo: b.dataset.v } }); await carregar(); const y = scrollY; desenhar(); scrollTo(0, y); },
  metaPeso: () => abrir(`<h2>Minha meta de peso</h2><form class="col" data-form="metaPeso"><label>Quero chegar em (kg)<input name="peso" inputmode="decimal" required value="${String(S.meta?.dados.peso || '').replace('.', ',')}"></label><button class="btn">Salvar meta</button></form>`),
  editarPesagem: b => { const p = S.pesagens.find(x => x.id === b.dataset.id); formPesagem({ ...p.dados, data: p.data }, 'Editar pesagem', p.id); },
  opcao: b => { S.opcoes.restricoes = $('#restr').value; S.opcoes[b.dataset.c] = b.dataset.c === 'dias' ? +b.dataset.v : b.dataset.v; S.sugestao = null; const y = scrollY; desenhar(); scrollTo(0, y); },
  gerar: () => { S.opcoes.restricoes = $('#restr').value; S.sugestao = montarTreino(S.opcoes, S.pesagens[0]); const y = scrollY; desenhar(); scrollTo(0, y); },
  usarSugestao: () => confirmar('Salvar? As fichas automáticas anteriores serão substituídas.', async () => {
    for (const f of S.fichas.filter(f => f.dados.origem === 'auto')) await api('excluir', { id: f.id });
    for (const [i, f] of S.sugestao.fichas.entries()) await salvar('fichas', { dados: { ...f, nome: `${i + 1}. ${f.nome}` } });
    S.sugestao = null; await carregar(); location.hash = 'treino'; aviso('Fichas salvas');
  }),
  agua: async b => { const d = planoDados(); d.agua[hoje()] = Math.max(0, (d.agua[hoje()] || 0) + +b.dataset.d); await salvarPlano(d); desenhar(); },
  comi: async b => { const d = planoDados(), i = +b.dataset.i, l = d.feitos[hoje()] || []; d.feitos[hoje()] = l.includes(i) ? l.filter(x => x !== i) : [...l, i]; await salvarPlano(d); const y = scrollY; desenhar(); scrollTo(0, y); },
  trocas: () => { S.troca = !S.troca; desenhar(); },
  refeicao: b => { const i = +b.dataset.i, r = planoDados().refeicoes[i] || { nome: '', itens: '', troca: '', kcal: '' }; S.ref = i; abrir(`<h2>Refeição</h2><form class="col" data-form="refeicao"><label>Nome<input name="nome" required value="${esc(r.nome)}"></label><label>Alimentos<textarea name="itens" rows="3" required>${esc(r.itens)}</textarea></label><label>Troca fácil<textarea name="troca" rows="2">${esc(r.troca)}</textarea></label><label>Calorias aproximadas<input name="kcal" inputmode="numeric" value="${esc(r.kcal)}"></label><button class="btn">Salvar</button></form>${i >= 0 ? '<button class="btn sec" data-a="tirarRefeicao">Excluir refeição</button>' : ''}`); },
  tirarRefeicao: async () => { const d = planoDados(); d.refeicoes.splice(S.ref, 1); d.feitos = {}; await salvarPlano(d); desenhar(); },
  desde: b => { S.desdeInicio = !!b.dataset.v; const y = scrollY; desenhar(); scrollTo(0, y); },
  convite: b => { const p = S.pessoas.find(x => x.id === b.dataset.id); partilha('Convite de ' + p.nome, `Olá, ${p.nome.split(' ')[0]}! Seu acesso ao app Ritmo:\n${linkApp()}#convite-${p.codigo}\nE-mail: ${p.email}\nCódigo: ${p.codigo}\nAbra o link e crie sua senha.`); },
  mais: b => { const p = S.pessoas.find(x => x.id === b.dataset.id); S.alvo = p.id; abrir(`<h2>${esc(p.nome)}</h2><button class="btn sec" data-a="redefinir">Redefinir senha (gera novo código)</button><button class="btn sec" data-a="bloquear" data-v="${p.ativo ? '' : 1}">${p.ativo ? 'Bloquear acesso' : 'Liberar acesso'}</button>${p.pendente ? '<button class="btn sec" data-a="remover">Excluir cadastro</button>' : ''}`); },
  redefinir: () => confirmar('Redefinir a senha? A pessoa criará uma nova com o código.', async () => { await api('redefinirSenha', { userId: S.alvo }); await ir(); aviso('Novo código gerado. Toque em “Enviar convite”.'); }),
  bloquear: async b => { await api('definirAtivo', { userId: S.alvo, ativo: !!b.dataset.v }); await ir(); },
  remover: async () => { await api('removerConvite', { userId: S.alvo }); await ir(); },
  ver: async b => {
    const p = S.pessoas.find(x => x.id === b.dataset.id);
    const [r, f] = await Promise.all([api('lista', { tabela: 'registros', userId: p.id }), api('lista', { tabela: 'fichas', userId: p.id })]);
    S.fichasDe = f.itens;
    abrir(`<h2>${esc(p.nome)}</h2><div>${r.itens.slice(0, 8).map(x => linhaReg({ ...x, tipo: x.dados.tipoReg })).join('') || vazio('Sem atividades.')}</div><h2>Fichas</h2><div>${f.itens.map(x => `<div class="item"><div>${esc(x.dados.nome)}</div><button class="btn sec mini" data-a="ficha" data-id="${esc(x.id)}" data-u="${esc(p.id)}">Editar</button></div>`).join('') || vazio('Sem fichas.')}</div><button class="btn" data-a="ficha" data-u="${esc(p.id)}">+ Ficha para ${esc(p.nome.split(' ')[0])}</button>`);
  }
};

const FORMS = {
  admin: async v => { await api('criarAdmin', v); await entrou(); },
  entrar: async v => { await api('entrar', v); await entrou(); },
  convite: async v => { await api('primeiroAcesso', v); await entrou(); },
  corrida: async v => {
    const km = num(v.km), seg = segundos(v.tempo);
    if (!(km > 0 && km <= 300 && seg > 0)) return aviso('Confira a distância e o tempo');
    await registrar('corrida', v.data, { km, seg, tipo: v.tipo, obs: v.obs }); await atualizar(); aviso('Corrida salva');
  },
  outra: async v => { const min = num(v.min); if (!(min > 0)) return aviso('Informe a duração'); await registrar('outro', v.data, { atividade: v.atividade, min, km: num(v.km), obs: v.obs }); await atualizar(); aviso('Atividade salva'); },
  ficha: async (v, f) => {
    const exercicios = [...f.querySelectorAll('[data-ex]')].map(el => Object.fromEntries([...el.querySelectorAll('[data-c]')].map(i => [i.dataset.c, i.value.trim()]))).filter(e => e.nome);
    if (!exercicios.length) return aviso('Inclua pelo menos um exercício');
    if (exercicios.some(e => e.video && !youtube(e.video))) return aviso('Use um link do YouTube que comece com https://');
    const e = S.editando, antiga = (e.user_id ? S.fichasDe : S.fichas).find(x => x.id === e.id);
    await salvar('fichas', { id: e.id, user_id: e.user_id, dados: { nome: v.nome, origem: antiga?.dados.origem === 'auto' ? 'editada' : antiga?.dados.origem || 'manual', exercicios } });
    if (e.user_id) { fechar(); aviso('Ficha salva para a pessoa'); } else await atualizar();
  },
  metaPeso: async v => {
    const peso = num(v.peso);
    if (!(peso >= 30 && peso <= 250)) return aviso('Informe um peso em kg, por exemplo 75');
    await salvar('planos', { id: S.meta?.id, data: hoje(), dados: { ...S.meta?.dados, tipo: 'meta', peso } }); await atualizar(); aviso('Meta salva');
  },
  pesagem: async (v, f) => {
    const dados = {};
    for (const [k, t, , min, max] of CAMPOS) if (v[k]) { const n = num(v[k]); if (n === null || n < min || n > max) return aviso('Valor fora do esperado em ' + t); dados[k] = n; }
    for (const [k] of TEXTOS) if (v[k]) dados[k] = v[k];
    if (!dados.peso) return aviso('Informe pelo menos o peso');
    await salvar('pesagens', { id: v.id || undefined, data: v.data, dados }); await atualizar(); aviso(v.id ? 'Pesagem corrigida' : 'Pesagem salva');
  },
  refeicao: async v => { const d = planoDados(), r = { nome: v.nome, itens: v.itens, troca: v.troca, kcal: num(v.kcal) || 0 }; S.ref >= 0 ? d.refeicoes[S.ref] = r : d.refeicoes.push(r); await salvarPlano(d); desenhar(); },
  convidar: async v => { const r = await api('convidar', v); S.pessoas = (await api('pessoas')).pessoas; desenhar(); ACOES.convite({ dataset: { id: S.pessoas.find(p => p.codigo === r.codigo).id } }); },
  perfil: async v => { S.user = (await api('atualizarPerfil', v)).user; desenhar(); aviso('Dados salvos'); },
  senha: async (v, f) => { await api('trocarSenha', v); f.reset(); aviso('Senha trocada'); }
};

function tratar(e) {
  console.error(e);
  if (e.status === 401 && S.user) { S.user = null; desenhar(); }
  aviso(e.message || 'Algo deu errado');
}
document.addEventListener('click', e => {
  if (e.target.id === 'modal') return fechar();
  const b = e.target.closest('[data-a]');
  if (!b) return;
  e.preventDefault();
  Promise.resolve(ACOES[b.dataset.a](b)).catch(tratar);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, botao = f.querySelector('button:not([type=button])');
  if (f.ocupado) return;
  f.ocupado = true; if (botao) botao.disabled = true;
  FORMS[f.dataset.form](Object.fromEntries(new FormData(f)), f).catch(tratar).finally(() => { f.ocupado = false; if (botao) botao.disabled = false; });
});
document.addEventListener('input', e => {
  const s = e.target.dataset.serie;
  if (s) { const [i, j, c] = s.split(','), t = treinoAtual(); t.exercicios[i].series[j][c] = e.target.value; gravarTreino(t); }
  const f = e.target.closest('[data-form=corrida]');
  if (f) $('#pace').textContent = ritmo({ km: num(f.km.value), seg: segundos(f.tempo.value) }) + ' /km';
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.arquivo && t.files[0]) {
    const a = t.files[0];
    if (t.dataset.arquivo === 'imagem') lerImagem(a).catch(tratar);
    else if (t.dataset.arquivo === 'gpx') a.text().then(importarCorrida).catch(tratar);
    else a.text().then(x => { const v = lerPesagem(x); formPesagem(v, 'Confira os valores do arquivo'); }).catch(tratar);
    t.value = '';
  }
  if (t.hasAttribute('data-fator')) { const d = planoDados(); d.fator = +t.value; salvarPlano(d).then(desenhar).catch(tratar); }
});
addEventListener('hashchange', () => { if (S.user) ir().catch(tratar); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; });

async function criarExemplo() {
  await api('criarAdmin', { nome: 'Visitante', email: 'visitante@exemplo.com', senha: 'exemplo123' });
  const dia = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
  for (const [n, km, seg, tipo] of [[1, 5.2, 1872, 'Leve'], [5, 9.4, 3520, 'Longão'], [9, 4, 1400, 'Tiro'], [16, 6, 2260, 'Leve']]) await registrar('corrida', dia(n), { km, seg, tipo });
  for (const n of [2, 4, 8, 11, 15]) await registrar('musculacao', dia(n), { nome: 'Peito e tríceps', duracao_min: 52, exercicios: [{ nome: 'Supino reto', series: [{ reps: 10, kg: 40 }, { reps: 8, kg: 45 }] }] });
  for (const f of montarTreino({ objetivo: 'Condicionar', nivel: 'Médio', dias: 3 }).fichas) await salvar('fichas', { dados: { ...f, origem: 'manual' } });
  await salvar('pesagens', { data: dia(3), dados: { peso: 75, imc: 24.5, gordura: 20, musculo: 56, agua: 57, ossea: 3, gorduraVisceral: 8, tmb: 1650, idadeMetabolica: 35 } });
}
async function entrou() {
  S.user = (await api('estado')).user; S.precisaAdmin = false; S.entrada = 'entrar';
  await carregar();
  if (location.hash.startsWith('#convite') || !location.hash) history.replaceState(null, '', '#inicio');
  await ir();
}
async function voltouRede() {
  if (DEMO || !S.user) return;
  await Offline.enviar();
  await carregar();
  if ($('#modal').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) desenhar();
}
addEventListener('online', () => voltouRede().catch(tratar));
addEventListener('offline', () => Offline.mostrar());
setInterval(() => { if (S.user && Offline.fila(S.user.id).length) voltouRede().catch(tratar); }, 30000);
(async () => {
  try {
    const e = await api('estado');
    S.precisaAdmin = e.precisaAdmin;
    if (location.hash.startsWith('#convite')) S.entrada = 'convite';
    if (e.user && !location.hash.startsWith('#convite')) await entrou(); else desenhar();
  } catch (e) {
    $('#app').innerHTML = `<div class="entrada"><h1>Ritmo</h1><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Tentar de novo</button></div>`;
  }
  if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
