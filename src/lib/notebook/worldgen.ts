/**
 * Worldbuilding · Geradores procedurais (sem custo, rodam no aparelho).
 * Tudo nasce de uma semente em texto: a mesma semente gera o mesmo resultado,
 * então dá para guardar ou compartilhar uma rolagem.
 */

export type GenKind = 'nome' | 'npc' | 'lugar' | 'mundo' | 'gancho';
export type NameStyle = 'pedra' | 'seda' | 'imperial' | 'areia' | 'bruma' | 'mare';
export type GenFlavor = 'fantasia' | 'futuro';

export interface GenField {
  label: string;
  value: string;
}
export interface GenResult {
  id: string;
  kind: GenKind;
  title: string;
  summary: string;
  /** modelo de artigo usado ao guardar como verbete */
  template?: string;
  fields: GenField[];
  /** partes que também podem virar verbetes (facções, regiões, NPCs) */
  children?: GenResult[];
  seed: string;
  ai?: boolean;
}

/** O que o gerador sabe do mundo (para usar nomes que já existem). */
export interface GenContext {
  flavor: GenFlavor;
  style: NameStyle;
  people?: string[];
  places?: string[];
  factions?: string[];
  species?: string[];
}

// ------------------------------------------------------------------ sorte

function hash(s: string) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  // finalizador (murmur3): sementes parecidas ("x:f0", "x:f1") viram números bem diferentes
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export class Dice {
  private s: number;
  constructor(seed: string) {
    this.s = hash(seed) || 1;
    for (let i = 0; i < 4; i++) this.next();
  }
  next() {
    // mulberry32
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number) {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }
  /** n itens diferentes */
  some<T>(list: readonly T[], n: number): T[] {
    const pool = [...list];
    const out: T[] = [];
    while (pool.length && out.length < n) out.push(pool.splice(Math.floor(this.next() * pool.length), 1)[0]);
    return out;
  }
  chance(p: number) {
    return this.next() < p;
  }
}

const SEED_WORDS = ['corvo', 'ambar', 'sal', 'ferro', 'lume', 'brasa', 'nevoa', 'cobre', 'junco', 'vau', 'cinza', 'orvalho', 'pedra', 'seiva', 'trovao', 'musgo', 'vidro', 'marfim', 'ouro', 'lobo'];
export function newSeed() {
  const a = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  const b = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  return `${a}-${b}-${Math.floor(Math.random() * 900 + 100)}`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "a e b", ou "a, b" quando algum já tem "e" dentro */
const both = (a: string, b: string) => (/ e /.test(a + b) ? `${a}; ${b}` : `${a} e ${b}`);
/** desfaz encontros de três consoantes ("Haldrrun" → "Haldrun") */
function smooth(name: string) {
  let s = name.replace(/(.)\1{2,}/g, '$1$1');
  for (let guard = 0; guard < 6; guard++) {
    const m = s.match(/[^aeiouyáéíóú]{3,}/i);
    if (!m || m.index === undefined) break;
    s = s.slice(0, m.index + 1) + s.slice(m.index + 2);
  }
  return s;
}
const rid = (d: Dice) => Math.floor(d.next() * 1e9).toString(36);

// ------------------------------------------------------------------ nomes

export const NAME_STYLES: { id: NameStyle; label: string; sample: string }[] = [
  { id: 'pedra', label: 'Pedra', sample: 'ásperos, de montanha e frio' },
  { id: 'seda', label: 'Seda', sample: 'longos, fluidos, cheios de vogais' },
  { id: 'imperial', label: 'Imperial', sample: 'solenes, de corte e senado' },
  { id: 'areia', label: 'Areia', sample: 'secos, de deserto e caravana' },
  { id: 'bruma', label: 'Bruma', sample: 'sombrios, de pântano e segredo' },
  { id: 'mare', label: 'Maré', sample: 'curtos e claros, de ilha e porto' },
];

const SYL: Record<NameStyle, { a: string[]; m: string[]; z: string[]; fz: string[] }> = {
  pedra: { a: ['Kar', 'Thor', 'Grim', 'Bjal', 'Dur', 'Vok', 'Ulf', 'Rag', 'Hal', 'Brun', 'Sig', 'Eir', 'Har', 'Tor'], m: ['g', 'ra', 'nd', 'kel', 'dr', 'ul', 'sk', 'va'], z: ['ek', 'mund', 'rik', 'ulf', 'grim', 'ar', 'olf', 'stan', 'vald'], fz: ['hild', 'run', 'dis', 'gerd', 'veig', 'ra'] },
  seda: { a: ['Ae', 'Lin', 'Sil', 'Var', 'Ith', 'El', 'Ny', 'Thal', 'Ser', 'Lua', 'Ira', 'Fae'], m: ['la', 'ri', 'en', 'ae', 'li', 'wy', 'the', 'si'], z: ['rien', 'wyn', 'thil', 'las', 'dor', 'ion', 'nar'], fz: ['nae', 'iel', 'wen', 'ra', 'lia', 'sse'] },
  imperial: { a: ['Aur', 'Val', 'Cas', 'Sev', 'Mar', 'Oct', 'Tib', 'Luc', 'Fla', 'Cor', 'Dru', 'Qui'], m: ['er', 'ell', 'ian', 'or', 'ent', 'av', 'il'], z: ['ius', 'us', 'ian', 'ax', 'or', 'ent', 'ano'], fz: ['ia', 'ella', 'ina', 'ora', 'ilia', 'a'] },
  areia: { a: ['Zar', 'Qan', 'Sah', 'Mir', 'Kesh', 'Rah', 'Ida', 'Tam', 'Nas', 'Bal', 'Jah', 'Ous'], m: ['a', 'ir', 'ah', 'em', 'ul', 'ad', 'is'], z: ['im', 'ad', 'ar', 'esh', 'un', 'ir', 'oun'], fz: ['a', 'ira', 'ah', 'ime', 'eh', 'ya'] },
  bruma: { a: ['Mor', 'Gash', 'Vel', 'Nyx', 'Dra', 'Oth', 'Ska', 'Vey', 'Mal', 'Zir', 'Cro', 'Hesk'], m: ['ag', 'th', 'ul', 'ev', 'yr', 'og', 'ck'], z: ['oth', 'ul', 'rak', 'eth', 'ys', 'gor', 'mar'], fz: ['ys', 'eth', 'ra', 'iss', 'yl', 'ah'] },
  mare: { a: ['Ka', 'Lo', 'Mae', 'Nu', 'Ti', 'Ha', 'Li', 'Wa', 'Ko', 'Pe', 'Ri', 'Ta'], m: ['lo', 'ni', 'ka', 'mu', 'ha', 'le'], z: ['o', 'ku', 'ni', 'lo', 'na', 'ki'], fz: ['a', 'ini', 'ea', 'ani', 'ue', 'la'] },
};

export function personName(d: Dice, style: NameStyle, female = d.chance(0.5)) {
  const s = SYL[style];
  const mid = d.chance(0.45) ? d.pick(s.m) : '';
  return cap(smooth(`${d.pick(s.a)}${mid}${d.pick(female ? s.fz : s.z)}`.toLowerCase()));
}

const SURNAME_A = ['Pedra', 'Vale', 'Fero', 'Lume', 'Corvo', 'Cinza', 'Alto', 'Sal', 'Ferro', 'Bruma', 'Monte', 'Junco', 'Rio', 'Brasa', 'Ouro'];
const SURNAME_B = ['forte', 'escuro', 'claro', 'mão', 'ponte', 'velho', 'fundo', 'lança', 'sangue', 'vento', 'luz', 'neve'];

export function fullName(d: Dice, style: NameStyle, female?: boolean) {
  const first = personName(d, style, female);
  const r = d.next();
  if (r < 0.4) return `${first} ${personName(d, style, false)}`;
  if (r < 0.75) return `${first} ${d.pick(SURNAME_A)}${d.pick(SURNAME_B)}`;
  return `${first} ${d.pick(['de', 'da', 'do'])} ${placeRoot(d, style)}`;
}

function placeRoot(d: Dice, style: NameStyle) {
  const s = SYL[style];
  return cap(smooth(`${d.pick(s.a)}${d.pick(s.z)}`.toLowerCase()));
}

const PLACE_PRE = ['Porto', 'Vau', 'Alto', 'Pedra', 'Ponte', 'Vale', 'Forte', 'Torre', 'Cruz', 'Poço', 'Campo', 'Baixa'];
const PLACE_POST = ['Velho', 'Negro', 'das Cinzas', 'do Sal', 'dos Ventos', 'Partido', 'de Ferro', 'das Garças', 'Sem Nome', 'do Juramento'];

export function placeName(d: Dice, style: NameStyle) {
  const root = placeRoot(d, style);
  const r = d.next();
  if (r < 0.35) return root;
  if (r < 0.65) return `${d.pick(PLACE_PRE)} ${root}`;
  if (r < 0.85) return `${root} ${d.pick(PLACE_POST)}`;
  return `${d.pick(PLACE_PRE)} ${d.pick(PLACE_POST)}`;
}

const FACTION_A = ['Ordem', 'Casa', 'Liga', 'Irmandade', 'Companhia', 'Círculo', 'Conselho', 'Mão', 'Coroa', 'Guarda', 'Assembleia', 'Véu'];
const FACTION_B = ['do Sol Partido', 'das Sete Chaves', 'de Cinza', 'Silenciosa', 'do Juramento', 'dos Afogados', 'Rubra', 'da Última Lâmpada', 'das Marés', 'de Ferro Velho', 'dos Que Esperam'];
const FACTION_FUT = ['Consórcio', 'Diretório', 'Coletivo', 'Sindicato', 'Frota', 'Protocolo', 'Núcleo', 'Rede'];
const FACTION_FUT_B = ['Helix', 'Aurora', 'do Anel Externo', 'Vesper', 'da Órbita Baixa', 'Meridiano', 'Kessler', 'do Vazio'];

export function factionName(d: Dice, style: NameStyle, flavor: GenFlavor) {
  if (flavor === 'futuro') return `${d.pick(FACTION_FUT)} ${d.chance(0.4) ? placeRoot(d, style) : d.pick(FACTION_FUT_B)}`;
  return d.chance(0.3) ? `Casa ${placeRoot(d, style)}` : `${d.pick(FACTION_A)} ${d.pick(FACTION_B)}`;
}

// ------------------------------------------------------------------ tabelas

const T = {
  fantasia: {
    species: ['Humano', 'Humana', 'Anão', 'Meio-gigante', 'Povo do bosque', 'Povo das marés', 'Nascido da cinza'],
    jobs: ['ferreira', 'contrabandista', 'escriba do templo', 'caçador de recompensas', 'herbalista', 'guarda do portão', 'taverneira', 'cartógrafo', 'coveiro', 'mercadora de sal', 'cavaleiro sem terra', 'parteira', 'ladrão aposentado', 'sacerdotisa', 'barqueiro', 'alquimista falido', 'arauto', 'domadora de feras'],
    gov: ['conselho de anciãos', 'senhor feudal', 'guilda mercante', 'teocracia', 'prefeito eleito', 'capitão da guarnição', 'família de banqueiros', 'ninguém, desde a última revolta'],
    economy: ['sal e peixe seco', 'minério de ferro', 'vinho', 'lã e tecidos', 'pedágio da ponte', 'madeira', 'peregrinos', 'contrabando', 'cavalos', 'especiarias de caravana', 'vidro', 'mercenários'],
    landmark: ['uma torre inclinada que ninguém ousa derrubar', 'um mercado coberto sobre o rio', 'a estátua decapitada de um rei antigo', 'um templo construído dentro de uma árvore', 'muralhas mais velhas que a cidade', 'um poço onde se jogam promessas', 'o farol apagado há uma geração', 'uma arena de pedra cheia de musgo'],
    problem: ['crianças estão sumindo à noite', 'o poço principal secou', 'dois herdeiros disputam o governo', 'uma praga atinge o gado', 'bandidos fecharam a estrada do norte', 'o templo exige um novo tributo', 'algo cava túneis sob as casas', 'a colheita apodreceu num só dia', 'um exército acampou a dois dias daqui'],
    sense: ['cheiro de pão e fumaça de turfa', 'sinos que tocam fora de hora', 'gritos de vendedores e gaivotas', 'silêncio pesado e janelas fechadas', 'música de alaúde vindo das tavernas', 'o martelar constante das forjas'],
  },
  futuro: {
    species: ['Humano', 'Humana', 'Sintético', 'Colono de baixa gravidade', 'Híbrido genético', 'Consciência transferida'],
    jobs: ['mecânica de dobra', 'contrabandista de dados', 'médico de bordo', 'piloto de carga', 'segurança corporativa', 'engenheira de terraformação', 'negociador sindical', 'catadora de sucata orbital', 'pregador do culto do sinal', 'hacker freelance', 'operadora de drones', 'burocrata do registro'],
    gov: ['diretoria corporativa', 'inteligência administrativa', 'conselho sindical', 'governador nomeado', 'junta militar', 'assembleia de colonos', 'ninguém, desde o apagão'],
    economy: ['mineração de asteroides', 'água congelada', 'reparo de naves', 'farmacêuticos', 'dados e computação', 'hidroponia', 'combustível de fusão', 'turismo de gravidade zero'],
    landmark: ['um elevador espacial parado no meio do caminho', 'o casco de uma nave colonizadora usada como bairro', 'uma cúpula de jardins suspensos', 'a antena que capta um sinal que ninguém decifrou', 'um mercado em gravidade zero', 'o monumento aos primeiros que morreram aqui'],
    problem: ['o reciclador de ar está falhando', 'a corporação quer evacuar o setor', 'uma IA local parou de responder', 'colonos estão sumindo nos túneis de serviço', 'uma greve paralisou as docas', 'um vírus apaga memórias de implantes', 'uma nave desconhecida pede para atracar'],
    sense: ['zumbido constante de ventilação', 'luz azul de anúncios holográficos', 'cheiro de ozônio e óleo quente', 'avisos automáticos em três idiomas', 'silêncio de corredores pressurizados'],
  },
};

const TRAITS = ['fala baixo e escolhe bem as palavras', 'ri alto de tudo', 'desconfia de estrangeiros', 'é gentil até ser contrariada', 'coleciona dívidas e favores', 'tem pavor de água funda', 'nunca olha nos olhos', 'conta mentiras pequenas por hábito', 'é leal a ponto de ser perigoso', 'perdeu a fé e esconde isso', 'é curioso demais para o próprio bem', 'mede tudo em moedas'];
const WANTS = ['pagar uma dívida antiga', 'reencontrar um irmão desaparecido', 'subir de posição a qualquer custo', 'proteger a família de um segredo', 'vingar uma humilhação', 'ir embora daqui para sempre', 'provar que é inocente', 'recuperar algo que foi roubado', 'ser lembrado depois de morrer', 'esquecer o que viu'];
const SECRETS = ['trabalha para uma facção rival', 'é herdeiro de um título esquecido', 'matou alguém por engano', 'está doente e não contou a ninguém', 'roubou o que tem', 'ouve uma voz que mais ninguém ouve', 'vendeu um amigo', 'não é quem diz ser', 'sabe onde está o que todos procuram', 'deve a vida a um inimigo'];
const QUIRKS = ['brinca com uma moeda entre os dedos', 'cheira a cravo', 'cita provérbios inventados', 'tem uma cicatriz que muda de história a cada vez', 'anota tudo num caderno minúsculo', 'assobia sempre a mesma canção', 'usa luvas mesmo no calor', 'chama todo mundo pelo sobrenome'];
const LOOKS = ['alto e ossudo', 'baixa e larga de ombros', 'de cabelo grisalho precoce', 'com tatuagens nas mãos', 'sempre impecável', 'com roupas remendadas', 'de olhos claros demais', 'com um dente de metal', 'de voz rouca e pouca altura'];
const RUMORS = ['dizem que o governante já morreu e alguém fala em nome dele', 'há ouro escondido sob o templo', 'uma bruxa vive na estrada velha e cobra pedágio em segredos', 'o mercador mais rico negocia com quem não devia', 'os sinos tocaram sozinhos na noite do eclipse', 'alguém viu o filho do ferreiro voltar dos mortos', 'um mapa antigo foi vendido por engano na feira'];

// ------------------------------------------------------------------ geradores

export function genName(seed: string, ctx: GenContext): GenResult {
  const d = new Dice(seed);
  const people = Array.from({ length: 6 }, (_, i) => fullName(d, ctx.style, i % 2 === 0));
  const places = Array.from({ length: 4 }, () => placeName(d, ctx.style));
  const factions = Array.from({ length: 3 }, () => factionName(d, ctx.style, ctx.flavor));
  return {
    id: rid(d),
    kind: 'nome',
    seed,
    title: `Nomes ${NAME_STYLES.find((s) => s.id === ctx.style)?.label.toLowerCase()}`,
    summary: '',
    fields: [
      { label: 'Pessoas', value: people.join(', ') },
      { label: 'Lugares', value: places.join(', ') },
      { label: 'Facções', value: factions.join(', ') },
    ],
  };
}

export function genNpc(seed: string, ctx: GenContext): GenResult {
  const d = new Dice(seed);
  const t = T[ctx.flavor];
  const female = d.chance(0.5);
  const name = fullName(d, ctx.style, female);
  const job = d.pick(t.jobs);
  const species = ctx.species?.length && d.chance(0.7) ? d.pick(ctx.species) : d.pick(t.species);
  const from = ctx.places?.length && d.chance(0.6) ? d.pick(ctx.places) : placeName(d, ctx.style);
  const trait = d.pick(TRAITS);
  const want = d.pick(WANTS);
  return {
    id: rid(d),
    kind: 'npc',
    seed,
    template: 'personagem',
    title: name,
    summary: `${cap(job)} que ${trait}.`,
    fields: [
      { label: 'Espécie', value: species },
      { label: 'Idade', value: String(d.int(17, 74)) },
      { label: 'Ocupação', value: job },
      { label: 'Origem', value: from },
      { label: 'Aparência', value: d.pick(LOOKS) },
      { label: 'Personalidade', value: trait },
      { label: 'Quer', value: want },
      { label: 'Segredo', value: d.pick(SECRETS) },
      { label: 'Trejeito', value: d.pick(QUIRKS) },
      ...(ctx.factions?.length && d.chance(0.5) ? [{ label: 'Afiliação', value: d.pick(ctx.factions) }] : []),
    ],
  };
}

const SIZES = [
  { label: 'Aldeia', min: 40, max: 300 },
  { label: 'Vila', min: 300, max: 2500 },
  { label: 'Cidade', min: 2500, max: 30000 },
  { label: 'Metrópole', min: 30000, max: 400000 },
];

export function genSettlement(seed: string, ctx: GenContext): GenResult {
  const d = new Dice(seed);
  const t = T[ctx.flavor];
  const size = SIZES[Math.min(3, Math.floor(d.next() * d.next() * 4.6))];
  const pop = Math.round(d.int(size.min, size.max) / 10) * 10;
  const name = placeName(d, ctx.style);
  const economy = d.some(t.economy, 2);
  const npcs = [0, 1, 2].map((i) => genNpc(`${seed}:npc${i}`, ctx));
  return {
    id: rid(d),
    kind: 'lugar',
    seed,
    template: 'assentamento',
    title: name,
    summary: `${size.label} de ${economy[0]}, onde ${d.pick(t.problem)}.`,
    fields: [
      { label: 'Tipo', value: size.label },
      { label: 'População', value: String(pop) },
      { label: 'Governo', value: d.pick(t.gov) },
      { label: 'Economia', value: both(economy[0], economy[1]) },
      { label: 'Marco', value: d.pick(t.landmark) },
      { label: 'Ao chegar', value: d.pick(t.sense) },
      { label: 'Problema', value: d.pick(t.problem) },
      { label: 'Boato', value: d.pick(RUMORS) },
    ],
    children: npcs,
  };
}

const PREMISE_A = {
  fantasia: ['Um império de mil anos', 'Um arquipélago de cidades-estado', 'Um vale isolado entre montanhas', 'Um continente partido por um deserto vivo', 'Uma terra de magia minguante', 'Uma terra erguida sobre os ossos de deuses mortos'],
  futuro: ['Uma colônia esquecida pela Terra', 'Um sistema governado por corporações', 'Uma frota de naves-geração', 'Um planeta oceânico de cidades flutuantes', 'Uma estação no limite do espaço conhecido', 'Uma rede de mundos ligados por portais instáveis'],
};
const PREMISE_B = ['acaba de perder seu governante', 'descobriu que sua história oficial é mentira', 'está à beira de uma guerra civil', 'recebe visitantes de muito longe pela primeira vez', 'vê o fim de uma era anunciado no céu', 'depende de um recurso que está acabando', 'esconde um crime fundador'];
const TONES = ['esperança contra o desgaste', 'intriga política e lealdades partidas', 'aventura e descoberta', 'horror lento e mistério', 'sobrevivência e escassez', 'fábula melancólica'];
const GOALS = ['tomar o poder central', 'preservar a ordem antiga', 'abrir as fronteiras', 'controlar o recurso escasso', 'despertar algo adormecido', 'apagar um segredo', 'vingar uma traição antiga', 'unir os povos à força'];
const METHODS = ['com dinheiro e chantagem', 'com fé e sermões', 'com espadas e medo', 'com espiões pacientes', 'com leis e tribunais', 'com milagres encenados', 'com acordos secretos'];
const REGION_FEAT = {
  fantasia: ['florestas onde o tempo passa devagar', 'planícies de grama cor de ferrugem', 'montanhas ocas cheias de minas', 'pântanos de água morna e nevoeiro', 'costas de falésias brancas', 'um deserto de vidro'],
  futuro: ['cânions de gelo sob uma lua vermelha', 'cidades-colmeia subterrâneas', 'oceanos de metano', 'anéis de destroços habitados', 'florestas de fungos gigantes', 'planícies de painéis solares abandonados'],
};
const MYSTERIES = ['Por que ninguém lembra o que aconteceu no ano do eclipse?', 'Quem constrói as torres que aparecem do nada?', 'O que há no fundo do lago que nunca congela?', 'Para onde foi o povo que vivia aqui antes?', 'Por que os mapas antigos mostram uma cidade que não existe?', 'De quem é a voz no sinal que chega toda noite?'];

export function genWorld(seed: string, ctx: GenContext): GenResult {
  const d = new Dice(seed);
  const premise = `${d.pick(PREMISE_A[ctx.flavor])} que ${d.pick(PREMISE_B)}.`;
  const goals = d.some(GOALS, 3);
  const methods = d.some(METHODS, 3);
  const factions: GenResult[] = [0, 1, 2].map((i) => {
    const dd = new Dice(`${seed}:f${i}`);
    const name = factionName(dd, ctx.style, ctx.flavor);
    const goal = goals[i];
    return {
      id: rid(dd),
      kind: 'mundo',
      seed: `${seed}:f${i}`,
      template: 'organizacao',
      title: name,
      summary: `Quer ${goal}, ${methods[i]}.`,
      fields: [
        { label: 'Líder', value: fullName(dd, ctx.style) },
        { label: 'Objetivo', value: goal },
      ],
    };
  });
  const regions: GenResult[] = [0, 1, 2].map((i) => {
    const dd = new Dice(`${seed}:r${i}`);
    const feat = dd.pick(REGION_FEAT[ctx.flavor]);
    return { id: rid(dd), kind: 'mundo', seed: `${seed}:r${i}`, template: 'local', title: placeName(dd, ctx.style), summary: `Terra de ${feat}.`, fields: [{ label: 'Paisagem', value: feat }] };
  });
  const hooks = genHooks(`${seed}:h`, { ...ctx, factions: factions.map((f) => f.title), places: regions.map((r) => r.title) }, 4);
  return {
    id: rid(d),
    kind: 'mundo',
    seed,
    title: placeName(d, ctx.style),
    summary: premise,
    fields: [
      { label: 'Premissa', value: premise },
      { label: 'Tom', value: d.pick(TONES) },
      { label: 'Conflito central', value: `${factions[0].title} contra ${factions[1].title}, enquanto ${factions[2].title} espera` },
      { label: 'Mistério', value: d.pick(MYSTERIES) },
      { label: 'Ganchos', value: hooks.fields.map((f) => f.value).join('\n') },
    ],
    children: [...factions, ...regions],
  };
}

const HOOKS = [
  'Um mensageiro chega morto a {lugar}, com uma carta selada em nome de {faccao}.',
  '{pessoa} oferece uma fortuna para alguém buscar o que foi esquecido em {lugar}.',
  'Os mapas de {lugar} mudaram durante a noite, e só os viajantes percebem.',
  '{faccao} acusa {pessoa} de traição; o julgamento é amanhã ao meio-dia.',
  'Um incêndio em {lugar} revela uma porta que não estava nas plantas.',
  'A caravana enviada por {faccao} sumiu na estrada, mas os cavalos voltaram sozinhos.',
  '{pessoa} pede proteção e se recusa a dizer de quem está fugindo.',
  'Uma criança em {lugar} fala uma língua que ninguém ensinou a ela.',
  'Os sinos de {lugar} anunciam um funeral, e ninguém sabe de quem.',
  '{faccao} paga bem por um serviço simples, e esse é exatamente o problema.',
  'Um velho inimigo de {pessoa} aparece pedindo ajuda.',
  'Alguém trocou a relíquia mais sagrada guardada por {faccao} por uma cópia perfeita.',
];

export function genHooks(seed: string, ctx: GenContext, n = 5): GenResult {
  const d = new Dice(seed);
  const fill = (s: string) =>
    s
      .replace(/\{lugar\}/g, () => (ctx.places?.length && d.chance(0.7) ? d.pick(ctx.places) : placeName(d, ctx.style)))
      .replace(/\{faccao\}/g, () => (ctx.factions?.length && d.chance(0.7) ? d.pick(ctx.factions) : factionName(d, ctx.style, ctx.flavor)))
      .replace(/\{pessoa\}/g, () => (ctx.people?.length && d.chance(0.7) ? d.pick(ctx.people) : fullName(d, ctx.style)));
  const hooks = d.some(HOOKS, n).map(fill);
  return { id: rid(d), kind: 'gancho', seed, title: 'Ganchos de aventura', summary: '', fields: hooks.map((h, i) => ({ label: `Gancho ${i + 1}`, value: h })) };
}

export function generate(kind: GenKind, seed: string, ctx: GenContext): GenResult {
  switch (kind) {
    case 'nome':
      return genName(seed, ctx);
    case 'npc':
      return genNpc(seed, ctx);
    case 'lugar':
      return genSettlement(seed, ctx);
    case 'mundo':
      return genWorld(seed, ctx);
    default:
      return genHooks(seed, ctx);
  }
}
