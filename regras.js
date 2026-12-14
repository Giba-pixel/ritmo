// Exercícios, montagem de treino, plano alimentar e leitura da balança.
// [nome, grupo, áreas que exigem cuidado, dica]
const EXERCICIOS = [
  ['Supino reto', 'peito', 'ombro', 'Pés firmes, escápulas juntas. Desça a barra até a linha do peito e empurre sem tirar o quadril do banco.'],
  ['Supino inclinado com halteres', 'peito', 'ombro', 'Banco a cerca de 30°. Desça os halteres ao lado do peito, com cotovelos um pouco fechados.'],
  ['Peck deck (voador)', 'peito', '', 'Costas apoiadas, cotovelos levemente dobrados. Feche sem bater os pesos.'],
  ['Puxada na frente', 'costas', '', 'Peito alto, puxe a barra até o alto do peito levando os cotovelos para baixo.'],
  ['Remada sentada', 'costas', '', 'Coluna reta. Puxe em direção ao abdômen e junte as escápulas.'],
  ['Remada curvada', 'costas', 'lombar', 'Joelhos semiflexionados, coluna neutra. Puxe a barra até o abdômen.'],
  ['Agachamento livre', 'pernas', 'joelho lombar', 'Pés na largura dos ombros, joelhos acompanhando as pontas dos pés, coluna neutra.'],
  ['Leg press', 'pernas', 'joelho', 'Lombar sempre apoiada. Não trave os joelhos no final.'],
  ['Cadeira extensora', 'pernas', 'joelho', 'Suba controlando e desça devagar, sem impulso.'],
  ['Mesa flexora', 'pernas', '', 'Quadril apoiado. Flexione até onde conseguir sem levantar o quadril.'],
  ['Ponte de glúteos', 'pernas', '', 'Deitado, empurre o chão com os calcanhares e eleve o quadril sem arquear a lombar.'],
  ['Panturrilha em pé', 'pernas', '', 'Suba na ponta dos pés, segure um instante e desça até alongar.'],
  ['Desenvolvimento com halteres', 'ombros', 'ombro lombar', 'Sentado com encosto. Empurre para cima sem arquear as costas.'],
  ['Elevação lateral', 'ombros', 'ombro', 'Suba até a altura dos ombros, cotovelos levemente dobrados, sem balançar.'],
  ['Face pull na polia', 'ombros', '', 'Puxe a corda em direção ao rosto, abrindo os cotovelos.'],
  ['Tríceps na polia', 'triceps', '', 'Cotovelos colados ao corpo. Estenda até o fim e volte devagar.'],
  ['Tríceps francês', 'triceps', 'ombro', 'Cotovelos apontados para cima, desça o peso atrás da cabeça com controle.'],
  ['Rosca direta', 'biceps', '', 'Cotovelos parados ao lado do corpo, sem embalo do tronco.'],
  ['Rosca martelo', 'biceps', '', 'Palmas voltadas uma para a outra, suba sem mover os ombros.'],
  ['Prancha', 'abdomen', '', 'Corpo alinhado, abdômen e glúteos firmes. Respire normalmente.'],
  ['Abdominal supra', 'abdomen', 'lombar', 'Eleve só as escápulas do chão, sem puxar o pescoço.']
].map(([nome, grupo, cuidado, dica]) => ({ nome, grupo, cuidado, dica }));

const OBJETIVOS = ['Emagrecer', 'Ganhar massa', 'Condicionar', 'Correr melhor'];
function montarTreino({ objetivo, nivel, dias, restricoes }, pesagem) {
  const txt = String(restricoes || '').toLowerCase();
  const areas = [['joelho', /joelho/], ['ombro', /ombro/], ['lombar', /lombar|coluna|costas|h[eé]rnia/]].filter(a => a[1].test(txt)).map(a => a[0]);
  const livre = e => !areas.some(a => e.cuidado.includes(a));
  const series = nivel === 'Iniciante' ? 3 : nivel === 'Avançado' ? 4 : 3 + (objetivo === 'Ganhar massa' ? 1 : 0);
  const reps = { 'Emagrecer': '12-15', 'Ganhar massa': '8-12', 'Condicionar': '12', 'Correr melhor': '10-12' }[objetivo];
  const porGrupo = nivel === 'Iniciante' ? 1 : 2;
  const pegar = (grupos, q, salto) => grupos.flatMap(g => { const l = EXERCICIOS.filter(e => e.grupo === g && livre(e)); return l.map((_, i) => l[(i + salto) % l.length]).slice(0, q); });
  const divisoes = {
    2: [['Corpo inteiro A', ['pernas', 'peito', 'costas', 'ombros', 'abdomen'], 0], ['Corpo inteiro B', ['pernas', 'costas', 'peito', 'biceps', 'triceps'], 1]],
    3: [['Peito, ombro e tríceps', ['peito', 'ombros', 'triceps'], 0], ['Costas e bíceps', ['costas', 'biceps', 'abdomen'], 0], ['Pernas', ['pernas', 'abdomen'], 0]],
    4: [['Peito e tríceps', ['peito', 'triceps'], 0], ['Costas e bíceps', ['costas', 'biceps'], 0], ['Pernas', ['pernas'], 0], ['Ombros e abdômen', ['ombros', 'abdomen'], 0]]
  };
  divisoes[5] = [...divisoes[4], ['Corpo inteiro leve', ['pernas', 'peito', 'costas', 'abdomen'], 2]];
  const fichas = divisoes[dias].map(([nome, grupos, salto]) => ({
    nome, origem: 'auto',
    exercicios: grupos.flatMap(g => pegar([g], g === 'pernas' ? porGrupo + 2 : grupos.length >= 4 ? 1 : porGrupo + 1, salto))
      .map(e => ({ nome: e.nome, series, reps: e.nome === 'Prancha' ? '30 s' : reps, carga: '', video: '' }))
  }));
  let cardio = { 'Emagrecer': 3, 'Ganhar massa': 1, 'Condicionar': 2, 'Correr melhor': 3 }[objetivo];
  const avisos = [];
  if (pesagem) {
    const v = pesagem.dados;
    if (v.gorduraVisceral >= 9 && cardio < 3) { cardio++; avisos.push(`Gordura visceral ${String(v.gorduraVisceral).replace('.', ',')} na balança: incluí um cardio a mais.`); }
    const idade = Math.floor((Date.now() - new Date(pesagem.data + 'T12:00')) / 864e5);
    if (idade > 60) avisos.push(`A última pesagem tem ${idade} dias. Faça uma nova para um treino mais fiel.`);
  } else avisos.push('Sem pesagem registrada: o treino usa só as suas respostas.');
  if (areas.length) avisos.push(`Tirei exercícios que costumam exigir ${areas.join(' e ')}. Procure avaliação profissional antes de treinar com dor.`);
  else if (txt.trim()) avisos.push('Não reconheci a restrição escrita. Confira os exercícios com um profissional.');
  const tipos = objetivo === 'Correr melhor' ? ['corrida leve 30 min', 'tiros 20 min', 'longão 45 min'] : ['caminhada ou corrida leve 30 min', 'bicicleta 30 min', 'tiros leves 20 min'];
  return { fichas, cardio: tipos.slice(0, cardio), avisos };
}

const PLANO_PADRAO = () => ({ fator: 1.55, feitos: {}, agua: {}, refeicoes: [
  ['Café da manhã', 420, 'Cuscuz, 2 ovos e café com leite', '2 fatias de pão, 2 ovos e café com leite'],
  ['Lanche da manhã', 205, '1 banana e um punhado de amendoim', '1 maçã e um punhado de amendoim'],
  ['Almoço', 590, 'Arroz, feijão, filé de frango e salada', 'Arroz, feijão, ovos ou peixe e salada'],
  ['Lanche da tarde', 315, 'Pão francês com queijo e 1 maçã', 'Tapioca com queijo e 1 fruta'],
  ['Jantar', 370, 'Sopa de legumes com frango', 'Macaxeira ou batata-doce com ovos'],
  ['Ceia', 180, 'Iogurte natural com aveia', '1 copo de leite e 1 fruta']
].map(([nome, kcal, itens, troca]) => ({ nome, kcal, itens, troca })) });

// [chave, rótulo, unidade, mínimo, máximo, padrão de busca (sem acento)]
const CAMPOS = [
  ['pesoIdeal', 'Peso corporal ideal', 'kg', 30, 150, /peso corporal ideal|peso ideal/],
  ['peso', 'Peso', 'kg', 25, 300, /^\W*peso\b(?!.*ideal)/],
  ['imc', 'IMC', '', 10, 80, /\bimc\b/],
  ['gordura', 'Gordura corporal', '%', 2, 75, /gordura corporal/],
  ['massaGorda', 'Massa gorda', 'kg', 1, 200, /massa gorda/],
  ['massaMagra', 'Massa livre de gordura', 'kg', 15, 200, /livre de gordura/],
  ['musculo', 'Massa muscular', 'kg', 10, 150, /massa muscular/],
  ['taxaMuscular', 'Taxa muscular', '%', 20, 99, /taxa muscular/],
  ['esqueletico', 'Massa musc. esquelética', '%', 10, 90, /massa musc\b\.?(?!ular)|esqueletica/],
  ['ossea', 'Massa óssea', 'kg', .5, 8, /massa ossea/],
  ['massaProteica', 'Massa proteica', 'kg', 2, 40, /massa prot/],
  ['proteina', 'Proteína', '%', 5, 35, /^\W*proteina/],
  ['umidade', 'Teor de umidade', 'kg', 10, 150, /umidade/],
  ['agua', 'Água corporal', '%', 25, 80, /agua corporal/],
  ['subcutanea', 'Gordura subcutânea', '%', 2, 70, /subcutanea/],
  ['gorduraVisceral', 'Gordura visceral', '', 1, 59, /visceral/],
  ['tmb', 'TMB', 'kcal', 600, 4000, /\btmb\b|\btmr\b/],
  ['idadeMetabolica', 'Idade metabólica', '', 10, 100, /idade metab/]
];
const TEXTOS = [['nivelObesidade', 'Nível de obesidade', /nivel de obesidade/], ['tipoCorpo', 'Tipo de corpo', /tipo de corpo/]];
const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

function lerPesagem(texto) {
  let linhas = String(texto).split(/\r?\n/).filter(l => l.trim());
  // CSV com uma linha de títulos e outra de valores
  const sep = linhas[0] && [';', '\t', ','].find(s => linhas[0].split(s).length > 3);
  const csv = !!(sep && linhas[1]);
  if (csv) { const v = linhas[linhas.length - 1].split(sep); linhas = linhas[0].split(sep).map((t, i) => `${t} ${v[i] ?? ''}`.replace(/"/g, '')); }
  else linhas = linhas.map(l => l.replace(/[;\t"]/g, ' '));
  linhas = linhas.map(l => l.replace(/(\d) ([.,]\d)/g, '$1$2').trim()); // "17 .6" -> "17.6"
  linhas = linhas.map(l => l.replace(/\b(\d{2,3}) (\d{1,2})(?=\s?\S?cal\b)/i, '$1$2')); // TMB: "167 8kcal" -> "1678kcal"
  const limpas = linhas.map(l => semAcento(l).toLowerCase());
  const numero = s => { const m = /\d+(?:[.,]\d+)?/.exec(s); return m ? Math.floor(parseFloat(m[0].replace(',', '.')) * 100 + 1e-6) / 100 : null; };
  const out = {};
  for (const [chave, , , min, max, re] of CAMPOS) {
    for (let i = 0; i < limpas.length && out[chave] === undefined; i++) {
      const m = re.exec(limpas[i]);
      if (!m) continue;
      let v = numero(limpas[i].slice(m.index + m[0].length));
      // rótulo quebrado em duas linhas: o valor fica na linha vizinha
      if (v === null && chave === 'esqueletico') v = [limpas[i + 1], limpas[i - 1]].filter(l => l && /^[\d.,]+\s*%/.test(l)).map(numero)[0] ?? null;
      if (v !== null && v >= min && v <= max) out[chave] = v;
    }
  }
  // o rótulo de duas linhas nem sempre é lido: usa o percentual entre "taxa muscular" e "massa óssea"
  if (out.esqueletico === undefined) {
    const a = limpas.findIndex(l => /taxa muscular/.test(l)), b = limpas.findIndex(l => /massa ossea/.test(l));
    if (a >= 0 && b > a) for (const l of limpas.slice(a + 1, b)) { const m = /(\d+(?:[.,]\d+)?)\s*%/.exec(l); if (m) { out.esqueletico = parseFloat(m[1].replace(',', '.')); break; } }
  }
  // rótulo lido errado: usa a posição da linha, já que o relatório segue sempre a mesma ordem
  const achados = CAMPOS.map(c => c[0]).filter(k => k !== 'pesoIdeal').concat('pesoIdeal').map(chave => {
    const c = CAMPOS.find(x => x[0] === chave);
    return { chave, min: c[3], max: c[4], linha: out[chave] === undefined ? -1 : limpas.findIndex(l => c[5].test(l)) };
  });
  achados.forEach((f, i) => {
    if (out[f.chave] !== undefined) return;
    let a = i - 1, b = i + 1;
    while (a >= 0 && achados[a].linha < 0) a--;
    while (b < achados.length && achados[b].linha < 0) b++;
    if (a < 0 || b >= achados.length || achados[b].linha - achados[a].linha !== b - a) return;
    const v = numero(limpas[achados[a].linha + i - a]);
    if (v !== null && v >= f.min && v <= f.max) out[f.chave] = v;
  });
  // o relatório usa uma casa decimal (só o peso usa duas): descarta o "%" ou "kg" lido como algarismo
  if (!csv) for (const k in out) if (k !== 'peso') out[k] = Math.floor(out[k] * 10 + 1e-6) / 10;
  for (const [chave, , re] of TEXTOS) {
    const i = limpas.findIndex(l => re.test(l));
    if (i >= 0) { const m = re.exec(limpas[i]); const r = linhas[i].trim().slice(m.index + m[0].length).replace(/^[\s:|]+|[|]+$/g, '').trim(); if (/^\p{L}[\p{L} -]{2,29}$/u.test(r)) out[chave] = r; }
  }
  const d = /(\d{2})\/(\d{2})\/(20\d{2})/.exec(texto);
  if (d) out.data = `${d[3]}-${d[2]}-${d[1]}`;
  return out;
}
