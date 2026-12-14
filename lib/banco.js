// Acesso ao Postgres. "q(sql, params)" devolve as linhas.
export const ESQUEMA = [
  `create table if not exists usuarios (id text primary key, nome text not null, email text not null unique, senha text, codigo text,
     papel text not null default 'membro' check (papel in ('admin','membro')), ativo boolean not null default true, meta int not null default 4)`,
  `create table if not exists sessoes (token text primary key, user_id text not null references usuarios on delete cascade, expira bigint not null)`,
  `create table if not exists itens (id text primary key, tabela text not null check (tabela in ('registros','fichas','pesagens','planos')),
     user_id text not null references usuarios on delete cascade, data text, dados jsonb not null)`,
  `create index if not exists itens_dono on itens (user_id, tabela)`,
  `create table if not exists tentativas (chave text primary key, n int not null, ate bigint not null)`
];
export function banco(q) {
  const um = async (s, p) => (await q(s, p))[0] || null;
  return {
    temAdmin: async () => !!(await um(`select 1 as x from usuarios where papel='admin' limit 1`)),
    usuario: ({ id, email }) => id !== undefined ? um('select * from usuarios where id=$1', [id]) : um('select * from usuarios where email=$1', [email]),
    usuarios: () => q('select * from usuarios order by nome'),
    usuarioCriar: u => q('insert into usuarios (id,nome,email,senha,codigo,papel,ativo,meta) values ($1,$2,$3,$4,$5,$6,$7,$8)', [u.id, u.nome, u.email, u.senha, u.codigo, u.papel, u.ativo, u.meta]),
    usuarioAlterar: (id, m) => {
      const k = Object.keys(m).filter(c => ['nome', 'senha', 'codigo', 'ativo', 'meta'].includes(c));
      return q(`update usuarios set ${k.map((c, i) => `${c}=$${i + 2}`).join(',')} where id=$1`, [id, ...k.map(c => m[c])]);
    },
    usuarioApagar: id => q('delete from usuarios where id=$1', [id]),
    sessao: async t => { const s = await um('select * from sessoes where token=$1', [t]); return s && { user_id: s.user_id, expira: Number(s.expira) }; },
    sessaoCriar: (t, u, e) => q('insert into sessoes values ($1,$2,$3)', [t, u, e]),
    sessaoApagar: t => q('delete from sessoes where token=$1', [t]),
    sessoesApagar: u => q('delete from sessoes where user_id=$1', [u]),
    tentativas: async c => { const t = await um('select * from tentativas where chave=$1', [c]); return t && { n: t.n, ate: Number(t.ate) }; },
    tentativasGravar: (c, n, ate) => q('insert into tentativas values ($1,$2,$3) on conflict (chave) do update set n=$2, ate=$3', [c, n, ate]),
    itens: (t, u) => q('select tabela,id,user_id,data,dados from itens where tabela=$1 and user_id=$2 order by data desc nulls last, id', [t, u]),
    item: id => um('select tabela,id,user_id,data,dados from itens where id=$1', [id]),
    itemGravar: i => q('insert into itens (tabela,id,user_id,data,dados) values ($1,$2,$3,$4,$5) on conflict (id) do update set data=$4, dados=$5', [i.tabela, i.id, i.user_id, i.data, JSON.stringify(i.dados)]),
    itemApagar: id => q('delete from itens where id=$1', [id])
  };
}
