// Fala com o servidor (modo online) ou guarda no aparelho (modo demonstração).
const Guarda = {
  mem: {},
  ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return this.mem[k] ?? null; } },
  gravar(k, v) { this.mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const DEMO = (window.RITMO || {}).modo === 'demo';
function bancoLocal() {
  const d = Guarda.ler('ritmo-demo') || { usuarios: [], sessoes: {}, itens: [], tentativas: {} };
  const salvar = () => Guarda.gravar('ritmo-demo', d);
  const copia = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const faz = f => async (...a) => { const r = f(...a); salvar(); return copia(r); };
  return {
    temAdmin: faz(() => d.usuarios.some(u => u.papel === 'admin')),
    usuario: faz(({ id, email }) => d.usuarios.find(u => id !== undefined ? u.id === id : u.email === email)),
    usuarios: faz(() => [...d.usuarios].sort((a, b) => a.nome.localeCompare(b.nome))),
    usuarioCriar: faz(u => { d.usuarios.push(u); }),
    usuarioAlterar: faz((id, m) => { Object.assign(d.usuarios.find(u => u.id === id), m); }),
    usuarioApagar: faz(id => { d.usuarios = d.usuarios.filter(u => u.id !== id); d.itens = d.itens.filter(i => i.user_id !== id); }),
    sessao: faz(t => d.sessoes[t]), sessaoCriar: faz((t, user_id, expira) => { d.sessoes[t] = { user_id, expira }; }),
    sessaoApagar: faz(t => { delete d.sessoes[t]; }),
    sessoesApagar: faz(u => { for (const t in d.sessoes) if (d.sessoes[t].user_id === u) delete d.sessoes[t]; }),
    tentativas: faz(c => d.tentativas[c]), tentativasGravar: faz((c, n, ate) => { d.tentativas[c] = { n, ate }; }),
    itens: faz((t, u) => d.itens.filter(i => i.tabela === t && i.user_id === u).sort((a, b) => String(b.data).localeCompare(String(a.data)))),
    item: faz(id => d.itens.find(i => i.id === id)),
    itemGravar: faz(i => { d.itens = d.itens.filter(x => x.id !== i.id); d.itens.push(copia(i)); }),
    itemApagar: faz(id => { d.itens = d.itens.filter(i => i.id !== id); })
  };
}
const aleatorio = n => crypto.getRandomValues(new Uint8Array(n));
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
async function resumo(s) {
  if (crypto.subtle) return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
  let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return 'x' + h;
}
const criptoDemo = {
  id: () => hex(aleatorio(12)), token: () => hex(aleatorio(32)), codigo: () => RitmoCore.codigoAleatorio(aleatorio(8)),
  resumo, hash: resumo, confere: async (s, h) => (await resumo(s)) === h
};
async function api(acao, dados) {
  if (!DEMO) return Offline.api(acao, dados || {});
  const r = await RitmoCore.executar(bancoLocal(), criptoDemo, { exigeCodigo: false }, acao, dados || {}, Guarda.ler('ritmo-demo-token'));
  if (r._token !== undefined) { Guarda.gravar('ritmo-demo-token', r._token); delete r._token; }
  return r;
}

/* ---------- servidor, com uso sem internet ---------- */
// O aparelho guarda a última cópia dos dados. O que for salvo sem internet entra numa fila e é enviado depois.
async function servidor(acao, dados) {
  let res, corpo;
  try {
    res = await fetch('/api', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, dados }), signal: AbortSignal.timeout?.(15000) });
    corpo = await res.json();
  } catch { const e = new Error('Sem internet. Essa parte só funciona conectado.'); e.semRede = true; throw e; }
  if (!res.ok) { const e = new Error(corpo.erro || 'Erro'); e.status = res.status; throw e; }
  return corpo;
}
const Offline = {
  enviando: null, semRede: false,
  cache: () => Guarda.ler('ritmo-cache') || { user: null, listas: {} },
  fila(uid) { return Guarda.ler('ritmo-fila-' + uid) || []; },
  gravarFila(uid, f) { Guarda.gravar('ritmo-fila-' + uid, f); this.mostrar(); },
  falhou: e => e.semRede || e.status >= 500,
  // lista guardada com as mudanças que ainda não foram enviadas
  lista(tabela, c) {
    let itens = [...(c.listas[tabela] || [])];
    for (const op of this.fila(c.user.id)) {
      if (op.tabela !== tabela) continue;
      itens = itens.filter(x => x.id !== op.id);
      if (op.item) itens.push(op.item);
    }
    return itens.sort((a, b) => String(b.data).localeCompare(String(a.data)));
  },
  async api(acao, dados) {
    const c = this.cache();
    if (acao === 'estado') {
      try {
        const r = await servidor(acao, dados);
        this.rede(true);
        Guarda.gravar('ritmo-cache', r.user ? { user: r.user, listas: c.user?.id === r.user.id ? c.listas : {} } : { user: null, listas: {} });
        if (r.user) await this.enviar();
        return r;
      } catch (e) {
        if (!this.falhou(e) || !c.user) throw e;
        this.rede(false);
        return { user: c.user, precisaAdmin: false };
      }
    }
    const propria = c.user && !dados.userId && !dados.item?.user_id;
    if (acao === 'lista' && propria) {
      try {
        const r = await servidor(acao, dados);
        this.rede(true);
        const novo = this.cache();
        novo.listas[dados.tabela] = r.itens; Guarda.gravar('ritmo-cache', novo);
        return { itens: this.lista(dados.tabela, novo) };
      } catch (e) {
        if (!this.falhou(e)) throw e;
        this.rede(false);
        return { itens: this.lista(dados.tabela, c) };
      }
    }
    if (acao === 'salvar' && propria) {
      return this.gravar(c, dados);
    }
    if (acao === 'excluir' && c.user) return this.excluir(c, dados);
    if (acao === 'sair') {
      await this.enviar();
      if (c.user && this.fila(c.user.id).length) throw new Error('Há registros ainda não enviados. Conecte à internet antes de sair.');
      const r = await servidor(acao, dados);
      Guarda.gravar('ritmo-cache', { user: null, listas: {} });
      return r;
    }
    const r = await servidor(acao, dados);
    if (r.user && (acao === 'entrar' || acao === 'primeiroAcesso' || acao === 'criarAdmin' || acao === 'atualizarPerfil'))
      Guarda.gravar('ritmo-cache', { user: r.user, listas: c.user?.id === r.user.id ? c.listas : {} });
    return r;
  },
  async gravar(c, dados) {
    const uid = c.user.id, tabela = dados.tabela, item = { ...dados.item };
    if (tabela === 'planos') item.id ||= (item.dados.tipo === 'meta' ? 'meta-' : 'plano-') + uid;
    else item.id ||= 'off-' + hex(aleatorio(12));
    const op = { acao: 'salvar', tabela, id: item.id, dados: { tabela, item }, item: { id: item.id, tabela, user_id: uid, data: item.data || null, dados: item.dados } };
    await this.enfileirar(uid, op);
    return { item: op.item };
  },
  async excluir(c, dados) {
    const uid = c.user.id, tabela = Object.keys(c.listas).find(t => this.lista(t, c).some(x => x.id === dados.id));
    if (!tabela) return servidor('excluir', dados);
    await this.enfileirar(uid, { acao: 'excluir', tabela, id: dados.id, dados: { id: dados.id } });
    return {};
  },
  async enfileirar(uid, op) {
    await this.enviando;
    this.gravarFila(uid, [...this.fila(uid), op]);
    const erro = await this.enviar();
    // recusado pelo servidor ou sessão vencida: avisa quem estava salvando
    if (erro && (erro.id === op.id || erro.e.status === 401)) throw erro.e;
  },
  // envia a fila na ordem; para se faltar internet ou a sessão vencer
  enviar() {
    return this.enviando ||= (async () => {
      let erro = null;
      for (;;) {
        const c = this.cache(), uid = c.user?.id, f = uid ? this.fila(uid) : [];
        if (!f.length) break;
        const op = f[0];
        try {
          const r = await servidor(op.acao, op.dados);
          this.rede(true);
          const novo = this.cache(), l = (novo.listas[op.tabela] || []).filter(x => x.id !== op.id);
          if (op.acao === 'salvar') l.push(r.item);
          novo.listas[op.tabela] = l; Guarda.gravar('ritmo-cache', novo);
        } catch (e) {
          if (this.falhou(e)) { this.rede(false); break; }
          if (e.status === 401) { erro = { id: null, e }; break; } // fica na fila até entrar de novo
          erro = { id: op.id, e }; // recusado pelo servidor: sai da fila para não travar os próximos
        }
        this.gravarFila(uid, this.fila(uid).slice(1));
        if (erro) { aviso('Não foi possível salvar: ' + erro.e.message); break; }
      }
      return erro;
    })().finally(() => { this.enviando = null; this.mostrar(); });
  },
  rede(ok) { this.semRede = !ok; this.mostrar(); },
  mostrar() {
    if (typeof document === 'undefined' || DEMO) return;
    let el = document.getElementById('rede');
    if (!el) { el = document.createElement('div'); el.id = 'rede'; el.setAttribute('role', 'status'); document.body.append(el); }
    const uid = this.cache().user?.id, n = uid ? this.fila(uid).length : 0, fora = this.semRede || navigator.onLine === false;
    el.textContent = fora ? `Sem internet${n ? ` · ${n} a enviar` : ''}` : n ? `${n} a enviar` : '';
    el.hidden = !el.textContent;
  }
};
