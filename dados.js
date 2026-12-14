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
  if (DEMO) {
    const r = await RitmoCore.executar(bancoLocal(), criptoDemo, { exigeCodigo: false }, acao, dados || {}, Guarda.ler('ritmo-demo-token'));
    if (r._token !== undefined) { Guarda.gravar('ritmo-demo-token', r._token); delete r._token; }
    return r;
  }
  let res, corpo;
  try {
    res = await fetch('/api', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, dados }) });
    corpo = await res.json();
  } catch { throw new Error('Sem conexão com o servidor. Confira a internet e a publicação na Vercel.'); }
  if (!res.ok) { const e = new Error(corpo.erro || 'Erro'); e.status = res.status; throw e; }
  return corpo;
}
