// Regras do app (login, convites e permissões). Usado pelo servidor (Vercel) e pelo modo demonstração.
(function (g) {
  const TABELAS = ['registros', 'fichas', 'pesagens', 'planos'];
  // quem pode o quê: peso e alimentação SÓ o dono; treinos o admin apenas lê; fichas o admin também edita
  const podeLer = (eu, t, dono) => dono === eu.id || (eu.papel === 'admin' && (t === 'registros' || t === 'fichas'));
  const podeGravar = (eu, t, dono) => dono === eu.id || (eu.papel === 'admin' && t === 'fichas');
  class Erro extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
  const falha = (m, s) => { throw new Erro(m, s); };
  const limpaEmail = e => String(e || '').trim().toLowerCase();
  const texto = (v, max = 80) => String(v ?? '').trim().slice(0, max);
  const publico = u => u && { id: u.id, nome: u.nome, email: u.email, papel: u.papel, ativo: u.ativo, meta: u.meta };
  const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const senhaOk = s => { if (String(s || '').length < 8) falha('A senha precisa ter pelo menos 8 caracteres'); return String(s); };
  const codigoLimpo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const DIAS = 864e5;

  async function executar(db, cx, env, acao, p = {}, token = null) {
    const novaSessao = async u => {
      const t = cx.token();
      await db.sessaoCriar(await cx.resumo(t), u.id, Date.now() + 30 * DIAS);
      return { user: publico(u), _token: t };
    };
    const limite = async chave => {
      const t = await db.tentativas(chave);
      if (t && t.n >= 8 && t.ate > Date.now()) falha('Muitas tentativas. Aguarde 15 minutos.', 429);
      return async () => db.tentativasGravar(chave, t && t.ate > Date.now() ? t.n + 1 : 1, Date.now() + 15 * 60e3);
    };
    let eu = null;
    if (token) {
      const s = await db.sessao(await cx.resumo(token));
      if (s && s.expira > Date.now()) eu = await db.usuario({ id: s.user_id });
      if (eu && !eu.ativo) eu = null;
    }

    if (acao === 'estado') return { user: publico(eu), precisaAdmin: !(await db.temAdmin()) };

    if (acao === 'criarAdmin') {
      if (await db.temAdmin()) falha('O administrador já foi criado');
      const email = limpaEmail(p.email);
      if (env.exigeCodigo) {
        if (!env.adminEmail || !env.adminCodigo) falha('Configure ADMIN_EMAIL e ADMIN_CODIGO na Vercel');
        const errou = await limite('admin');
        if (email !== limpaEmail(env.adminEmail) || codigoLimpo(p.codigo) !== codigoLimpo(env.adminCodigo)) { await errou(); falha('E-mail ou código de administrador incorreto'); }
      }
      if (!emailOk(email) || !texto(p.nome)) falha('Informe nome e e-mail válidos');
      const u = { id: cx.id(), nome: texto(p.nome), email, papel: 'admin', ativo: true, meta: 4, senha: await cx.hash(senhaOk(p.senha)), codigo: null };
      await db.usuarioCriar(u);
      return novaSessao(u);
    }

    if (acao === 'primeiroAcesso') {
      const email = limpaEmail(p.email), errou = await limite('convite:' + email), senha = senhaOk(p.senha);
      let u = await db.usuario({ email });
      const recupera = u && u.papel === 'admin' && env.adminCodigo && email === limpaEmail(env.adminEmail) && codigoLimpo(p.codigo) === codigoLimpo(env.adminCodigo);
      if (!u || !u.ativo || !(recupera || (u.codigo && codigoLimpo(u.codigo) === codigoLimpo(p.codigo)))) { await errou(); falha('E-mail ou código de convite incorreto'); }
      await db.usuarioAlterar(u.id, { senha: await cx.hash(senha), codigo: null });
      await db.sessoesApagar(u.id);
      return novaSessao(u);
    }

    if (acao === 'entrar') {
      const email = limpaEmail(p.email), errou = await limite('login:' + email);
      const u = await db.usuario({ email });
      if (!u || !u.ativo || !u.senha || !(await cx.confere(String(p.senha || ''), u.senha))) { await errou(); falha('E-mail ou senha incorretos'); }
      await db.tentativasGravar('login:' + email, 0, 0);
      return novaSessao(u);
    }

    if (!eu) falha('Entre novamente', 401);
    const admin = () => { if (eu.papel !== 'admin') falha('Somente o administrador', 403); };
    const tabela = () => { if (!TABELAS.includes(p.tabela)) falha('Tabela inválida'); return p.tabela; };

    switch (acao) {
      case 'sair': await db.sessaoApagar(await cx.resumo(token)); return { _token: '' };
      case 'trocarSenha':
        if (!(await cx.confere(String(p.atual || ''), eu.senha))) falha('Senha atual incorreta');
        await db.usuarioAlterar(eu.id, { senha: await cx.hash(senhaOk(p.nova)) });
        await db.sessoesApagar(eu.id);
        return novaSessao(eu);
      case 'atualizarPerfil':
        await db.usuarioAlterar(eu.id, { nome: texto(p.nome) || eu.nome, meta: Math.min(14, Math.max(1, parseInt(p.meta) || eu.meta)) });
        return { user: publico(await db.usuario({ id: eu.id })) };
      case 'lista': {
        const t = tabela(), dono = p.userId || eu.id;
        if (!podeLer(eu, t, dono)) falha('Esses dados são privados', 403);
        return { itens: await db.itens(t, dono) };
      }
      case 'salvar': {
        const t = tabela(), item = p.item || {};
        const dados = item.dados;
        if (!dados || typeof dados !== 'object' || JSON.stringify(dados).length > 60000) falha('Dados inválidos');
        const atual = item.id ? await db.item(String(item.id)) : null;
        const dono = atual ? atual.user_id : (item.user_id || eu.id);
        if ((atual && atual.tabela !== t) || !podeGravar(eu, t, dono)) falha('Sem permissão', 403);
        if (!(await db.usuario({ id: dono }))) falha('Pessoa não encontrada');
        const data = /^\d{4}-\d{2}-\d{2}$/.test(item.data || '') ? item.data : null;
        const novo = { tabela: t, id: atual ? atual.id : (t === 'planos' ? (dados.tipo === 'meta' ? 'meta-' : 'plano-') + dono : /^off-[0-9a-f]{24}$/.test(item.id) ? item.id : cx.id()), user_id: dono, data, dados };
        await db.itemGravar(novo);
        return { item: novo };
      }
      case 'excluir': {
        const a = await db.item(String(p.id || ''));
        if (!a) return {};
        if (!podeGravar(eu, a.tabela, a.user_id)) falha('Sem permissão', 403);
        await db.itemApagar(a.id);
        return {};
      }
      case 'pessoas':
        admin();
        return { pessoas: (await db.usuarios()).map(u => ({ ...publico(u), pendente: !u.senha, codigo: u.codigo })) };
      case 'convidar': {
        admin();
        const email = limpaEmail(p.email);
        if (!emailOk(email) || !texto(p.nome)) falha('Informe nome e e-mail válidos');
        if (await db.usuario({ email })) falha('Este e-mail já está cadastrado');
        const codigo = cx.codigo();
        await db.usuarioCriar({ id: cx.id(), nome: texto(p.nome), email, papel: p.papel === 'admin' ? 'admin' : 'membro', ativo: true, meta: 4, senha: null, codigo });
        return { codigo };
      }
      case 'redefinirSenha': case 'definirAtivo': case 'removerConvite': {
        admin();
        const u = await db.usuario({ id: String(p.userId || '') });
        if (!u || u.id === eu.id) falha('Não é possível fazer isso nesta conta');
        if (acao === 'definirAtivo') { await db.usuarioAlterar(u.id, { ativo: !!p.ativo }); await db.sessoesApagar(u.id); return {}; }
        if (acao === 'removerConvite') { if (u.senha || (await db.itens('registros', u.id)).length) falha('Conta já usada: bloqueie em vez de excluir'); await db.usuarioApagar(u.id); return {}; }
        const codigo = cx.codigo();
        await db.usuarioAlterar(u.id, { senha: null, codigo });
        await db.sessoesApagar(u.id);
        return { codigo };
      }
    }
    falha('Ação desconhecida', 404);
  }

  const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codigoAleatorio = bytes => Array.from(bytes, b => ALFA[b % 32]).join('').replace(/(.{4})/, '$1-');
  g.RitmoCore = { executar, Erro, codigoAleatorio, podeLer, podeGravar };
})(globalThis);
