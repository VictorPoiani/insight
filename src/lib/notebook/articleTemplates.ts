/**
 * Worldbuilding · Modelos de artigo.
 * Cada modelo traz os campos da Infobox, as seções do texto e perguntas-guia
 * que ajudam a escrever o verbete. O verbete guarda o modelo em
 * nota.data.codex.template; a categoria do Codex é escolhida (ou criada) pelo
 * nome em `category`.
 */
import type { EntryCategory } from './entries';
import type { GlyphName } from './glyphs';
import { slugKey, type CodexField, type CodexFieldType } from './codex';

export interface ArticleTemplate {
  id: string;
  name: string;
  glyph: GlyphName;
  kind: EntryCategory;
  /** categoria do Codex onde o verbete entra (criada se não existir) */
  category: string;
  /** frase curta que explica o modelo */
  hint: string;
  fields: CodexField[];
  /** títulos das seções do texto */
  sections: string[];
  /** perguntas-guia, mostradas ao lado do texto */
  questions: string[];
}

const f = (label: string, type: CodexFieldType, options?: string[]): CodexField => ({ key: slugKey(label), label, type, ...(options ? { options } : {}) });

export const ARTICLE_GROUPS: { name: string; ids: string[] }[] = [
  { name: 'Pessoas e povos', ids: ['personagem', 'divindade', 'especie', 'etnia', 'criatura', 'cargo', 'profissao'] },
  { name: 'Lugares', ids: ['assentamento', 'local', 'formacao', 'construcao', 'plano'] },
  { name: 'Sociedade', ids: ['organizacao', 'religiao', 'idioma', 'tradicao', 'lei', 'documento'] },
  { name: 'Coisas e saberes', ids: ['item', 'material', 'veiculo', 'tecnologia', 'magia', 'condicao'] },
  { name: 'História', ids: ['evento', 'conflito', 'mito'] },
];

export const ARTICLE_TEMPLATES: ArticleTemplate[] = [
  // ------------------------------------------------------------ pessoas e povos
  {
    id: 'personagem',
    name: 'Personagem',
    glyph: 'character',
    kind: 'personagem',
    category: 'Personagens',
    hint: 'Uma pessoa do mundo, de herói a figurante.',
    fields: [
      f('Nascimento', 'date'),
      f('Morte', 'date'),
      f('Espécie', 'entry'),
      f('Origem', 'entry'),
      f('Afiliação', 'entries'),
      f('Ocupação', 'text'),
      f('Aparência', 'long'),
      f('Situação', 'status', ['Vivo', 'Desaparecido', 'Morto', 'Desconhecido']),
    ],
    sections: ['Aparência', 'Personalidade', 'História', 'Relações', 'Segredos'],
    questions: [
      'O que essa pessoa quer mais do que tudo, e o que a impede?',
      'Do que ela tem medo, e quem sabe disso?',
      'Como os outros a descrevem quando ela não está na sala?',
      'Qual decisão do passado ainda pesa nela?',
      'Que hábito pequeno a denuncia?',
    ],
  },
  {
    id: 'divindade',
    name: 'Divindade',
    glyph: 'sparkle',
    kind: 'personagem',
    category: 'Religiões e Mitologia',
    hint: 'Deus, espírito ou entidade venerada.',
    fields: [
      f('Domínios', 'text'),
      f('Símbolo', 'text'),
      f('Panteão', 'entry'),
      f('Fiéis', 'entries'),
      f('Templo principal', 'entry'),
      f('Situação', 'status', ['Venerada', 'Esquecida', 'Proibida', 'Morta', 'Adormecida']),
    ],
    sections: ['Aparência e símbolos', 'Mitos', 'Culto', 'Relação com os mortais'],
    questions: [
      'A divindade existe de fato no mundo, ou só na fé?',
      'O que ela pede aos fiéis, e o que dá em troca?',
      'Quem a odeia, e por quê?',
      'Como um camponês a imagina, e como um sacerdote a explica?',
    ],
  },
  {
    id: 'especie',
    name: 'Espécie',
    glyph: 'feather',
    kind: 'conceito',
    category: 'Espécies e Culturas',
    hint: 'Povo inteligente com corpo e biologia próprios.',
    fields: [
      f('Expectativa de vida', 'text'),
      f('Altura média', 'text'),
      f('Terra natal', 'entry'),
      f('Idiomas', 'entries'),
      f('Origem', 'entry'),
      f('População', 'text'),
    ],
    sections: ['Anatomia', 'Ciclo de vida', 'Sociedade', 'Relação com outras espécies'],
    questions: [
      'O que o corpo dessa espécie torna fácil, e o que torna difícil?',
      'Como ela lida com a morte?',
      'Qual mal-entendido os outros povos têm sobre ela?',
      'O que uma criança dessa espécie aprende primeiro?',
    ],
  },
  {
    id: 'etnia',
    name: 'Etnia ou cultura',
    glyph: 'feather',
    kind: 'conceito',
    category: 'Espécies e Culturas',
    hint: 'Um grupo que partilha costumes, origem e identidade.',
    fields: [f('Espécie', 'entry'), f('Território', 'entries'), f('Idioma', 'entry'), f('Religião', 'entry'), f('Valores', 'long')],
    sections: ['Origem', 'Costumes', 'Vestimenta e culinária', 'Arte', 'Tensões'],
    questions: [
      'O que é sagrado para esse povo, e o que é vergonhoso?',
      'Como se dá um nome a uma criança?',
      'Qual festa reúne todo mundo, e o que se come nela?',
      'Quem fica de fora dessa identidade?',
    ],
  },
  {
    id: 'criatura',
    name: 'Criatura',
    glyph: 'skull',
    kind: 'conceito',
    category: 'Flora e Fauna',
    hint: 'Animal, monstro ou ser não inteligente.',
    fields: [
      f('Habitat', 'entries'),
      f('Dieta', 'text'),
      f('Tamanho', 'text'),
      f('Raridade', 'select', ['Comum', 'Incomum', 'Rara', 'Lendária']),
      f('Perigo', 'status', ['Inofensivo', 'Cautela', 'Perigoso', 'Mortal']),
      f('Usos', 'long'),
    ],
    sections: ['Aparência', 'Comportamento', 'Ecologia', 'Encontros'],
    questions: [
      'Como alguém percebe que ela está por perto antes de vê-la?',
      'Quem a caça, e o que fazem com o que sobra?',
      'Que lenda os moradores contam sobre ela?',
    ],
  },
  {
    id: 'cargo',
    name: 'Título ou cargo',
    glyph: 'crown',
    kind: 'conceito',
    category: 'Facções e Governos',
    hint: 'Posição de poder, nobreza ou honra.',
    fields: [f('Concedido por', 'entry'), f('Ocupante atual', 'entry'), f('Ocupantes anteriores', 'entries'), f('Criação', 'date'), f('Sucessão', 'text')],
    sections: ['Deveres', 'Privilégios', 'Insígnias', 'Ocupantes famosos'],
    questions: ['Como alguém conquista o cargo, e como o perde?', 'Que poder real ele dá, além do simbólico?', 'Quem cobiça o cargo agora?'],
  },
  {
    id: 'profissao',
    name: 'Profissão',
    glyph: 'briefcase',
    kind: 'conceito',
    category: 'Economia e Leis',
    hint: 'Ofício, guilda ou modo de ganhar a vida.',
    fields: [f('Guilda', 'entry'), f('Ferramentas', 'text'), f('Prestígio', 'select', ['Baixo', 'Médio', 'Alto']), f('Remuneração', 'text')],
    sections: ['O dia a dia', 'Formação', 'Riscos', 'Gírias do ofício'],
    questions: ['Quem faz esse trabalho, e quem jamais o faria?', 'Que segredo do ofício é guardado dos clientes?'],
  },

  // ------------------------------------------------------------ lugares
  {
    id: 'assentamento',
    name: 'Assentamento',
    glyph: 'castle',
    kind: 'lugar',
    category: 'Locais e Geografia',
    hint: 'Cidade, vila, aldeia ou posto avançado.',
    fields: [
      f('Tipo', 'select', ['Metrópole', 'Cidade', 'Vila', 'Aldeia', 'Posto avançado', 'Acampamento']),
      f('População', 'number'),
      f('Região', 'entry'),
      f('Governante', 'entry'),
      f('Fundação', 'date'),
      f('Economia', 'text'),
      f('Situação', 'status', ['Próspero', 'Estável', 'Em crise', 'Sitiado', 'Abandonado', 'Destruído']),
    ],
    sections: ['Primeiras impressões', 'Bairros e marcos', 'Governo', 'Economia', 'Problemas atuais', 'Boatos'],
    questions: [
      'Por que alguém construiu uma cidade justamente aqui?',
      'Que cheiro e que som recebem quem chega pelo portão?',
      'Quem manda de verdade, e quem manda no papel?',
      'O que a cidade teme neste momento?',
      'Onde os viajantes dormem, e quanto pagam?',
    ],
  },
  {
    id: 'local',
    name: 'Região ou local',
    glyph: 'world',
    kind: 'lugar',
    category: 'Locais e Geografia',
    hint: 'País, província, bioma ou território.',
    fields: [f('Tipo', 'select', ['Continente', 'País', 'Província', 'Região', 'Bioma', 'Ilha']), f('Parte de', 'entry'), f('Capital', 'entry'), f('Clima', 'text'), f('Habitantes', 'entries')],
    sections: ['Geografia', 'Clima', 'Povos', 'História', 'Recursos'],
    questions: ['O que separa esta região das vizinhas?', 'Quais rotas a atravessam, e quem as controla?', 'Que lugar daqui ninguém visita?'],
  },
  {
    id: 'formacao',
    name: 'Formação natural',
    glyph: 'mountain',
    kind: 'lugar',
    category: 'Locais e Geografia',
    hint: 'Montanha, rio, floresta, deserto, mar.',
    fields: [f('Tipo', 'select', ['Montanha', 'Rio', 'Lago', 'Floresta', 'Deserto', 'Mar', 'Caverna', 'Pântano']), f('Região', 'entry'), f('Tamanho', 'text'), f('Fauna', 'entries')],
    sections: ['Descrição', 'Perigos', 'Lendas'],
    questions: ['Como ela muda com as estações?', 'O que ela esconde?', 'Quem a considera sagrada?'],
  },
  {
    id: 'construcao',
    name: 'Construção',
    glyph: 'tower',
    kind: 'lugar',
    category: 'Locais e Geografia',
    hint: 'Castelo, templo, taverna, ponte, masmorra.',
    fields: [f('Tipo', 'select', ['Castelo', 'Templo', 'Taverna', 'Torre', 'Ponte', 'Masmorra', 'Biblioteca', 'Mercado']), f('Localização', 'entry'), f('Dono', 'entry'), f('Construção', 'date'), f('Situação', 'status', ['Em uso', 'Em reforma', 'Abandonada', 'Em ruínas'])],
    sections: ['Arquitetura', 'Cômodos', 'Quem frequenta', 'Segredos'],
    questions: ['Quem a construiu, e a que custo?', 'Que parte dela está proibida?', 'O que mudou desde que foi erguida?'],
  },
  {
    id: 'plano',
    name: 'Plano ou dimensão',
    glyph: 'moon',
    kind: 'lugar',
    category: 'Locais e Geografia',
    hint: 'Outro mundo, reino espiritual ou dimensão.',
    fields: [f('Acesso', 'long'), f('Regentes', 'entries'), f('Leis naturais', 'long'), f('Habitantes', 'entries')],
    sections: ['Natureza', 'Como se chega', 'Habitantes', 'Efeitos sobre os visitantes'],
    questions: ['O que funciona diferente lá?', 'Quem volta de lá, e como volta?'],
  },

  // ------------------------------------------------------------ sociedade
  {
    id: 'organizacao',
    name: 'Organização',
    glyph: 'crown',
    kind: 'organizacao',
    category: 'Facções e Governos',
    hint: 'Reino, guilda, ordem, culto, empresa, clã.',
    fields: [
      f('Tipo', 'select', ['Reino', 'Império', 'República', 'Guilda', 'Ordem', 'Culto', 'Clã', 'Companhia', 'Sociedade secreta']),
      f('Líder', 'entry'),
      f('Sede', 'entry'),
      f('Fundação', 'date'),
      f('Membros', 'text'),
      f('Alianças', 'entries'),
      f('Inimigos', 'entries'),
      f('Situação', 'status', ['Ativa', 'Em ascensão', 'Em declínio', 'Clandestina', 'Extinta']),
    ],
    sections: ['Objetivos', 'Estrutura', 'História', 'Recursos', 'Relações'],
    questions: [
      'O que a organização diz que quer, e o que quer de fato?',
      'Como alguém entra, e o que acontece com quem sai?',
      'De onde vem o dinheiro?',
      'Quem dentro dela está tramando contra o líder?',
    ],
  },
  {
    id: 'religiao',
    name: 'Religião',
    glyph: 'moon',
    kind: 'conceito',
    category: 'Religiões e Mitologia',
    hint: 'Fé organizada, seita ou filosofia.',
    fields: [f('Divindades', 'entries'), f('Fundador', 'entry'), f('Templo principal', 'entry'), f('Seguidores', 'text'), f('Clero', 'text'), f('Ritos', 'text')],
    sections: ['Crenças', 'Ritos e festas', 'Clero', 'Cismas', 'Influência política'],
    questions: ['O que acontece depois da morte, segundo essa fé?', 'Qual é o pecado mais grave?', 'Onde a religião e o poder se misturam?'],
  },
  {
    id: 'idioma',
    name: 'Idioma',
    glyph: 'quote',
    kind: 'conceito',
    category: 'Espécies e Culturas',
    hint: 'Língua, dialeto ou sistema de escrita.',
    fields: [f('Falantes', 'entries'), f('Escrita', 'text'), f('Família', 'entry'), f('Situação', 'status', ['Viva', 'Em declínio', 'Morta', 'Sagrada', 'Secreta'])],
    sections: ['Sonoridade', 'Escrita', 'Expressões', 'Palavras comuns'],
    questions: ['Como soa para quem não fala?', 'Que palavra não tem tradução?', 'Quem é proibido de aprender essa língua?'],
  },
  {
    id: 'tradicao',
    name: 'Tradição',
    glyph: 'flame',
    kind: 'conceito',
    category: 'Espécies e Culturas',
    hint: 'Festa, rito de passagem, costume.',
    fields: [f('Praticantes', 'entries'), f('Quando', 'text'), f('Origem', 'entry')],
    sections: ['Como acontece', 'Origem', 'Significado'],
    questions: ['O que acontece com quem não participa?', 'Que parte da tradição ninguém mais entende?'],
  },
  {
    id: 'lei',
    name: 'Lei ou tratado',
    glyph: 'briefcase',
    kind: 'conceito',
    category: 'Economia e Leis',
    hint: 'Lei, decreto, tratado, código.',
    fields: [f('Autoridade', 'entry'), f('Abrangência', 'entries'), f('Promulgação', 'date'), f('Penalidades', 'long'), f('Situação', 'status', ['Em vigor', 'Ignorada', 'Revogada'])],
    sections: ['Texto', 'Origem', 'Aplicação', 'Brechas'],
    questions: ['Quem se beneficia dessa lei?', 'Quem a quebra todos os dias sem ser punido?'],
  },
  {
    id: 'documento',
    name: 'Documento',
    glyph: 'chapter',
    kind: 'objeto',
    category: 'Itens e Artefatos',
    hint: 'Carta, livro, profecia, mapa, registro.',
    fields: [f('Autor', 'entry'), f('Escrito em', 'date'), f('Idioma', 'entry'), f('Paradeiro', 'entry')],
    sections: ['Conteúdo', 'Contexto', 'Cópias e versões'],
    questions: ['Quem leu esse documento, e quem não deveria?', 'O que ele omite?'],
  },

  // ------------------------------------------------------------ coisas e saberes
  {
    id: 'item',
    name: 'Item ou artefato',
    glyph: 'gem',
    kind: 'objeto',
    category: 'Itens e Artefatos',
    hint: 'Arma, relíquia, joia, ferramenta.',
    fields: [
      f('Tipo', 'select', ['Arma', 'Armadura', 'Relíquia', 'Joia', 'Ferramenta', 'Livro', 'Consumível']),
      f('Criador', 'entry'),
      f('Dono atual', 'entry'),
      f('Paradeiro', 'entry'),
      f('Raridade', 'select', ['Comum', 'Incomum', 'Raro', 'Único']),
      f('Poder', 'long'),
      f('Situação', 'status', ['Intacto', 'Perdido', 'Selado', 'Destruído']),
    ],
    sections: ['Descrição', 'História', 'Poderes', 'Donos'],
    questions: ['Por que alguém mataria por ele?', 'Que preço ele cobra de quem o usa?', 'Onde ele esteve durante os anos perdidos?'],
  },
  {
    id: 'material',
    name: 'Material',
    glyph: 'flask',
    kind: 'objeto',
    category: 'Itens e Artefatos',
    hint: 'Metal, erva, mineral, substância.',
    fields: [f('Origem', 'entries'), f('Valor', 'text'), f('Raridade', 'select', ['Comum', 'Incomum', 'Raro', 'Lendário']), f('Usos', 'long')],
    sections: ['Propriedades', 'Extração', 'Comércio'],
    questions: ['Quem controla a extração?', 'O que acontece quando o material acaba?'],
  },
  {
    id: 'veiculo',
    name: 'Veículo',
    glyph: 'anchor',
    kind: 'objeto',
    category: 'Itens e Artefatos',
    hint: 'Navio, carruagem, nave, montaria de guerra.',
    fields: [f('Tipo', 'text'), f('Dono', 'entry'), f('Tripulação', 'text'), f('Velocidade', 'text'), f('Situação', 'status', ['Em serviço', 'Avariado', 'Naufragado', 'Desaparecido'])],
    sections: ['Descrição', 'Tripulação', 'Viagens marcantes'],
    questions: ['Como ele se move, e o que o faz parar?', 'Que história a tripulação conta sobre ele?'],
  },
  {
    id: 'tecnologia',
    name: 'Tecnologia',
    glyph: 'rocket',
    kind: 'conceito',
    category: 'Magia e Tecnologia',
    hint: 'Invenção, técnica ou ciência.',
    fields: [f('Inventor', 'entry'), f('Invenção', 'date'), f('Acesso', 'select', ['Comum', 'Restrito', 'Secreto']), f('Usos', 'long')],
    sections: ['Funcionamento', 'Impacto', 'Limitações'],
    questions: ['O que mudou na vida comum depois dela?', 'Quem perdeu o emprego por causa dela?'],
  },
  {
    id: 'magia',
    name: 'Sistema de magia',
    glyph: 'sparkle',
    kind: 'conceito',
    category: 'Magia e Tecnologia',
    hint: 'Escola, dom, feitiço ou poder.',
    fields: [f('Fonte', 'text'), f('Custo', 'long'), f('Limites', 'long'), f('Quem pode usar', 'text'), f('Escolas', 'entries')],
    sections: ['Fonte', 'Regras', 'Custo', 'Praticantes', 'Na sociedade'],
    questions: [
      'De onde vem o poder, e ele pode acabar?',
      'O que a magia não consegue fazer, nunca?',
      'Quanto custa um feitiço, em corpo, tempo ou ouro?',
      'Como a lei trata quem a usa?',
    ],
  },
  {
    id: 'condicao',
    name: 'Condição ou doença',
    glyph: 'alert',
    kind: 'conceito',
    category: 'Magia e Tecnologia',
    hint: 'Doença, maldição, mutação.',
    fields: [f('Transmissão', 'text'), f('Sintomas', 'long'), f('Cura', 'text'), f('Letalidade', 'status', ['Baixa', 'Moderada', 'Alta', 'Fatal'])],
    sections: ['Sintomas', 'Origem', 'Tratamento', 'Estigma'],
    questions: ['Como a sociedade trata os doentes?', 'Quem lucra com a doença?'],
  },

  // ------------------------------------------------------------ história
  {
    id: 'evento',
    name: 'Evento histórico',
    glyph: 'agenda',
    kind: 'evento',
    category: 'História',
    hint: 'Acontecimento que mudou o mundo.',
    fields: [f('Início', 'date'), f('Fim', 'date'), f('Local', 'entry'), f('Envolvidos', 'entries'), f('Consequências', 'long')],
    sections: ['Antecedentes', 'O que aconteceu', 'Consequências', 'Versões'],
    questions: ['Quem conta essa história, e o que mudou na versão dele?', 'O que teria acontecido se desse errado?'],
  },
  {
    id: 'conflito',
    name: 'Conflito militar',
    glyph: 'flame',
    kind: 'evento',
    category: 'História',
    hint: 'Guerra, batalha, cerco, revolta.',
    fields: [
      f('Início', 'date'),
      f('Fim', 'date'),
      f('Local', 'entry'),
      f('Lado A', 'entries'),
      f('Lado B', 'entries'),
      f('Comandantes', 'entries'),
      f('Resultado', 'status', ['Em curso', 'Vitória do lado A', 'Vitória do lado B', 'Empate', 'Trégua']),
    ],
    sections: ['Causas', 'Forças', 'Batalhas', 'Desfecho', 'Memória'],
    questions: ['Por que cada lado acreditava estar certo?', 'Quem lucrou com a guerra?', 'Que ferida ela deixou?'],
  },
  {
    id: 'mito',
    name: 'Mito ou lenda',
    glyph: 'book',
    kind: 'conceito',
    category: 'Religiões e Mitologia',
    hint: 'História contada, verdadeira ou não.',
    fields: [f('Contado por', 'entries'), f('Personagens', 'entries'), f('Verdade', 'select', ['Verdadeiro', 'Parcialmente', 'Falso', 'Ninguém sabe'])],
    sections: ['A história', 'Variações', 'O que realmente aconteceu'],
    questions: ['Quando e para quem esse mito é contado?', 'O que ele ensina?'],
  },
];

export const articleTemplate = (id: string | null | undefined) => (id ? ARTICLE_TEMPLATES.find((t) => t.id === id) || null : null);

/** Texto inicial do verbete: as seções do modelo. */
export function templateMarkdown(t: ArticleTemplate) {
  return t.sections.map((s) => `## ${s}\n\n`).join('');
}
