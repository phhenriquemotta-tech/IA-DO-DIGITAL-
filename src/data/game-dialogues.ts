import type { RelationshipDecisionType } from "../lib/relationshipSystem";
import type { NarrativeMemoryKind } from "../lib/characterEngine";

export interface SimpleCharacterDialogues {
  greeting: {
    default: string;
    trust: string;
  };
  questions: Record<string, string>;
}

// Canonical DIALOGUES dictionary preserved from official specification.
export const DIALOGUES: Record<string, SimpleCharacterDialogues> = {
  marina: {
    greeting: {
      default: "Gabriel, precisamos conversar sobre o projeto.",
      trust: "Fico feliz que tenha voltado. Encontrei algo que pode ajudar.",
    },
    questions: {
      project: "O ARQUIVO foi desenvolvido para organizar registros digitais.",
      incident: "Ainda estamos verificando as divergências encontradas.",
      documents: "Alguns documentos precisam de uma análise mais cuidadosa.",
    },
  },
  rafael: {
    greeting: {
      default: "Você veio analisar os registros?",
      trust: "Consegui organizar algumas informações técnicas para você.",
    },
    questions: {
      system: "O sistema possui diferentes versões de documentação.",
      update: "Precisamos comparar os registros antes de tirar conclusões.",
      technical: "A estrutura do ARQUIVO possui vários componentes interligados.",
    },
  },
  helena: {
    greeting: {
      default: "Gabriel, espero que sua investigação esteja sendo cuidadosa.",
      trust: "Sua organização das informações está sendo importante.",
    },
    questions: {
      company: "A NEXORA está avaliando o ocorrido.",
      project: "O projeto precisa passar por uma revisão.",
      report: "Relatórios diferentes exigem uma análise responsável.",
    },
  },
  lucas: {
    greeting: {
      default: "Gabriel! Você encontrou alguma coisa nova?",
      trust: "Tenho algumas descobertas para compartilhar!",
    },
    questions: {
      university: "A biblioteca pode ter materiais antigos sobre o assunto.",
      research: "Encontrei uma referência interessante em um documento.",
      project: "Talvez possamos comparar os registros.",
    },
  },
  beatriz: {
    greeting: {
      default: "Você tem alguma informação que possa ser confirmada?",
      trust: "Consegui encontrar uma nova referência para nossa pesquisa.",
    },
    questions: {
      investigation: "Precisamos confirmar a origem de cada informação.",
      company: "Estou acompanhando as informações públicas da NEXORA.",
      source: "Uma fonte anônima não é suficiente para confirmar uma notícia.",
    },
  },
  andre: {
    greeting: {
      default: "Vamos analisar os documentos com calma.",
      trust: "Acredito que podemos avançar um pouco mais na investigação.",
    },
    questions: {
      documents: "Compare as versões e procure diferenças verificáveis.",
      history: "Projetos antigos podem ajudar a compreender o contexto.",
      evidence: "Uma hipótese não deve ser confundida com uma evidência.",
    },
  },
  eduardo: {
    greeting: {
      default: "Qual é o motivo da sua visita?",
      trust: "Talvez seja possível conversar sobre alguns registros.",
    },
    questions: {
      operations: "As operações seguem os procedimentos da empresa.",
      project: "O projeto está passando por uma avaliação.",
      records: "Os registros precisam ser analisados pelos responsáveis.",
    },
  },
};

export function generateDialogue({
  characterId,
  topic = "greeting",
  trust = 0,
}: {
  characterId: string;
  topic?: string;
  trust?: number;
}): string {
  const character = DIALOGUES[characterId];
  if (!character) {
    return "Não há diálogo disponível.";
  }
  if (topic === "greeting") {
    return trust >= 60 ? character.greeting.trust : character.greeting.default;
  }
  return (
    character.questions[topic] ||
    "Não tenho informações adicionais sobre esse assunto."
  );
}

export interface InteractiveDialogueChoice {
  id: string;
  label: string;
  responseText: string;
  decision?: RelationshipDecisionType;
  customTrustDelta?: number;
  memoryText?: string;
  memoryKind?: NarrativeMemoryKind;
  promiseText?: string;
  conflictText?: string;
  grantEvidenceId?: string;
  completeMissionId?: string;
  decisionLog?: {
    title: string;
    consequence: string;
  };
  unlockChapter?: number;
  requiresTrust?: number;
  requiresEvidenceId?: string;
  nextTopicId?: string;
}

export interface InteractiveDialogueTopic {
  id: string;
  label: string;
  prompt: string;
  requiresTrust?: number;
  choices: InteractiveDialogueChoice[];
}

export const INTERACTIVE_TOPICS: Record<string, InteractiveDialogueTopic[]> = {
  marina: [
    {
      id: "project",
      label: "Sobre o projeto ARQUIVO",
      prompt:
        "O ARQUIVO foi desenvolvido para organizar registros digitais da NEXORA com rastreabilidade. Mas, na revisão do último trimestre, três índices deixaram de bater com a ata original. Prefiro checar cada data antes de atribuir culpa a alguém.",
      choices: [
        {
          id: "marina_proj_method",
          label: "Vou organizar uma planilha comparativa com você antes de subir o caso.",
          responseText:
            "Obrigada, Gabriel. Trabalhar com método evita ruído. Anotei aqui que estamos alinhando as datas juntos — isso já me dá tranquilidade para abrir os registros iniciais.",
          decision: "helpful",
          memoryText: "Gabriel propôs comparar datas do ARQUIVO de forma organizada antes de escalar o caso.",
          memoryKind: "promise",
          promiseText: "Revisar cronologia do ARQUIVO junto a Marina antes de formalizar acusação",
          grantEvidenceId: "relatorio_divergente",
          decisionLog: {
            title: "Método de investigação inicial",
            consequence: "Marina confiou a Gabriel a referência do Relatório Divergente v1.",
          },
          unlockChapter: 2,
        },
        {
          id: "marina_proj_press",
          label: "Alguém apagou esses registros de propósito, Marina. Me diga quem foi.",
          responseText:
            "Não posso confirmar intenção sem prova documental. Se você partir para acusações antes da hora, vai fechar as portas que ainda temos abertas aqui na NEXORA.",
          decision: "suspicious",
          memoryText: "Gabriel pressionou Marina por um culpado antes de reunir provas.",
          memoryKind: "conflict",
          conflictText: "Acusação precipitada sem revisão prévia de protocolos",
          grantEvidenceId: "relatorio_divergente",
          unlockChapter: 2,
        },
      ],
    },
    {
      id: "incident",
      label: "Sobre as divergências",
      prompt:
        "Ainda estamos verificando as divergências encontradas entre o índice de maio e o consolidado enviado à diretoria. Se você já tem acesso à Engenharia, peça ao Rafael para checar a sequência de lotes.",
      choices: [
        {
          id: "marina_inc_respect",
          label: "Vou respeitar seu ritmo e checar os dados técnicos sem expor seu nome.",
          responseText:
            "Agradeço a discrição. Discrição não é omissão — é cuidado com quem ainda precisa trabalhar aqui amanhã.",
          decision: "honest",
          memoryText: "Gabriel se comprometeu a proteger o nome de Marina enquanto verifica os registros técnicos.",
          memoryKind: "promise",
          promiseText: "Proteger a identidade de Marina durante a apuração técnica",
        },
        {
          id: "marina_inc_bluff",
          label: "Falei com a diretoria e eles já autorizaram você a me entregar tudo.",
          responseText:
            "Eu acompanho a agenda da Helena todas as manhãs, Gabriel. Não há autorização registrada. Não tente me convencer com informação que não confere.",
          decision: "false_information",
          memoryText: "Gabriel tentou usar uma falsa autorização da diretoria com Marina.",
          memoryKind: "conflict",
          conflictText: "Uso de informação não confirmada sobre a diretoria",
        },
      ],
    },
    {
      id: "documents",
      label: "Análise de documentos (especial)",
      requiresTrust: 60,
      prompt:
        "Como você manteve sigilo e trabalhou com critério, vou dizer algo que não registrei na ata comum: guardei uma cópia comparativa antiga quando percebi que a revisão do lote 04 voltou com menos páginas. Se você tiver o Relatório Divergente v1 em mãos, pode apresentá-lo aqui para formalizarmos.",
      choices: [
        {
          id: "marina_doc_confirm",
          label: "Vamos registrar a diferença de páginas lado a lado com total rigor.",
          responseText:
            "Certo. O número de protocolo original permanece na margem inferior da versão v1. Use isso quando for conversar com a Helena ou com o Rafael.",
          decision: "respectful",
          memoryText: "Gabriel e Marina validaram a numeração de protocolo do Lote 04.",
          memoryKind: "shared_info",
          completeMissionId: "side_marina_lote04",
        },
      ],
    },
  ],

  rafael: [
    {
      id: "system",
      label: "Versões da documentação",
      prompt:
        "O sistema possui diferentes versões de documentação — especificamente a arquitetura base de 2027 e o aditivo operacional de 2028. A divergência que você quer entender não está no front-end, está na rotina de consolidação de registros.",
      choices: [
        {
          id: "rafael_sys_tech",
          label: "Me explique o fluxo de consolidação. Quero distinguir falha de alteração manual.",
          responseText:
            "Ótima pergunta. A maioria vem aqui pedindo um culpado e esquece de checar a ordem dos eventos. Vou liberar uma cópia do log de consistência para você revisar com calma.",
          decision: "honest",
          memoryText: "Rafael valorizou o interesse técnico de Gabriel em diferenciar falha de alteração manual.",
          memoryKind: "discovery",
          grantEvidenceId: "log_inconsistencia",
        },
        {
          id: "rafael_sys_skip",
          label: "Pula a parte técnica, só me diz se dá para vazar o servidor.",
          responseText:
            "Não. Eu não participo de vazamento nem respondo perguntas sem rigor técnico. Se quer ajuda, trate o caso como engenharia.",
          decision: "disrespectful",
          memoryText: "Gabriel pediu atalho irregular sem analisar a parte técnica.",
          memoryKind: "conflict",
          conflictText: "Desinteresse pelo rigor técnico e pedido de acesso irregular",
        },
      ],
    },
    {
      id: "update",
      label: "Comparação de registros",
      prompt:
        "Precisamos comparar os registros antes de tirar conclusões. Um lote pode ficar temporariamente fora do índice durante uma migração, mas a assinatura do hash deveria permanecer idêntica.",
      choices: [
        {
          id: "rafael_upd_helpful",
          label: "Vou cruzar seu log com o parecer do professor André na universidade.",
          responseText:
            "O André foi meu professor de estruturas documentais. Se ele validar esse padrão, a gente sai do campo da suspeita e entra no campo da prova verificável.",
          decision: "helpful",
          memoryText: "Gabriel combinou de cruzar o Log Técnico com o parecer do Prof. André.",
          memoryKind: "shared_info",
          grantEvidenceId: "log_inconsistencia",
        },
        {
          id: "rafael_upd_suspect",
          label: "Acho que você mesmo alterou esse registro para cobrir um erro antigo.",
          responseText:
            "Se eu quisesse cobrir erro, eu não teria preservado o log de auditoria no meu ambiente de testes. Meça suas acusações.",
          decision: "suspicious",
          memoryText: "Gabriel desconfiou da autoria de Rafael no incidente.",
          memoryKind: "conflict",
          conflictText: "Acusação direta contra o engenheiro responsável",
        },
      ],
    },
    {
      id: "technical",
      label: "Arquitetura interna (especial)",
      requiresTrust: 60,
      prompt:
        "Você demonstrou método. A estrutura do ARQUIVO possui vários componentes interligados — e numa versão anterior do módulo de espelhamento, eu já havia sinalizado um comportamento anômalo que permitiria suprimir anexos sem disparar alerta.",
      choices: [
        {
          id: "rafael_tech_close",
          label: "Isso muda tudo. Vou apresentar o Log de Consistência Técnica para documentar sua descoberta.",
          responseText:
            "Faça isso quando quiser. Só lembre: eu preciso do registro formalizado no histórico da conversa para sustentar essa informação diante do conselho.",
          decision: "respectful",
          memoryText: "Rafael explicou a vulnerabilidade histórica da camada de espelhamento.",
          memoryKind: "shared_info",
          completeMissionId: "side_rafael_hash",
        },
      ],
    },
  ],

  helena: [
    {
      id: "company",
      label: "Posição da NEXORA",
      prompt:
        "A NEXORA está avaliando o ocorrido dentro dos ritos internos. Minha obrigação como diretora administrativa é preservar a estabilidade da empresa — isso significa não encobrir problemas reais, mas também não incendiar departamentos com boatos.",
      choices: [
        {
          id: "helena_comp_diplomatic",
          label: "Concordo. Só trarei à diretoria fatos documentados e datas verificadas.",
          responseText:
            "Postura sensata, Gabriel. Sua organização das informações está sendo importante. Deixei uma nota sobre o protocolo executivo — examine quando puder.",
          decision: "honest",
          memoryText: "Gabriel alinhou com Helena que apresentará apenas dados verificáveis.",
          memoryKind: "decision",
          grantEvidenceId: "memorando_duplicado",
          decisionLog: {
            title: "Acordo de rigor com a Diretoria",
            consequence: "Helena abriu canal formal para receber evidências documentadas.",
          },
          unlockChapter: 3,
        },
        {
          id: "helena_comp_confront",
          label: "A empresa está escondendo tudo. Se não me responder, procuro a imprensa hoje.",
          responseText:
            "Ameaças não aceleram auditorias. Se a conversa seguir nesse tom, ela termina aqui. Traga evidências e voltaremos a falar como profissionais.",
          decision: "disrespectful",
          memoryText: "Gabriel ameaçou recorrer à imprensa durante reunião com Helena.",
          memoryKind: "conflict",
          conflictText: "Tensão institucional com a Diretoria Executiva",
          grantEvidenceId: "memorando_duplicado",
        },
      ],
    },
    {
      id: "report",
      label: "Relatórios divergentes",
      prompt:
        "Relatórios diferentes exigem uma análise responsável. Quem tem pressa para apontar um único nome quase sempre ignora a cadeia inteira de aprovação.",
      choices: [
        {
          id: "helena_rep_ask",
          label: "Se os dois setores enviaram versões diferentes, qual protocolo prevalece?",
          responseText:
            "O último protocolo assinado com carimbo de auditoria. Qualquer versão paralela precisa ser comparada formalmente com a cópia de operações.",
          decision: "helpful",
          memoryText: "Helena explicou o critério oficial de prevalência de protocolos.",
          memoryKind: "discovery",
        },
        {
          id: "helena_rep_bluff",
          label: "Eduardo me disse que você mandou arquivar o relatório antigo.",
          responseText:
            "Eu conheço o estilo do Eduardo. Ele não faria essa afirmação por escrito, e eu jamais emitiria ordem sem ata. Cuidado ao repetir conversas sem comprovação.",
          decision: "false_information",
          memoryText: "Gabriel atribuiu a Helena uma ordem não confirmada.",
          memoryKind: "conflict",
          conflictText: "Citação sem comprovação envolvendo a diretoria",
        },
      ],
    },
    {
      id: "project",
      label: "Revisão executiva (especial)",
      requiresTrust: 60,
      prompt:
        "Você conquistou espaço para ouvir algo delicado: o projeto precisa passar por uma revisão porque dois relatórios chegaram à minha mesa com conclusões opostas sobre o mesmo incidente. Se estiver com o Memorando Executivo Duplicado, apresente-o agora.",
      choices: [
        {
          id: "helena_proj_confirm",
          label: "Vou registrar o pedido de auditoria independente com os dois relatórios anexados.",
          responseText:
            "Ótimo. Assim a NEXORA enfrenta o fato pela raiz, sem expor injustamente quem trabalhou com integridade.",
          decision: "respectful",
          memoryText: "Gabriel propôs auditoria formal comparando ambos os relatórios.",
          memoryKind: "decision",
          completeMissionId: "side_helena_protocolo",
        },
      ],
    },
  ],

  lucas: [
    {
      id: "university",
      label: "Arquivos na universidade",
      prompt:
        "Gabriel! A biblioteca pode ter materiais antigos sobre o assunto — ontem eu fiquei até tarde revirando um índice público de 2025 e tropecei numa citação curiosa ao projeto ARQUIVO. Quer dar uma olhada comigo?",
      choices: [
        {
          id: "lucas_uni_collab",
          label: "Com certeza! Vamos catalogar essa fonte juntos e confirmar a data real.",
          responseText:
            "Boa! Adoro quando você entra no ritmo! Separei a referência da publicação arquivada aqui no seu inventário. A gente vai montar uma linha do tempo impecável!",
          decision: "helpful",
          memoryText: "Gabriel decidiu catalogar o acervo de 2025 em parceria com Lucas.",
          memoryKind: "conversation",
          grantEvidenceId: "publicacao_antiga",
        },
        {
          id: "lucas_uni_brush",
          label: "Publicação antiga não serve de nada, Lucas. Só quero documento interno.",
          responseText:
            "Pô, calma lá! Às vezes a pista que falta fora da empresa é justamente a que ninguém apagou. Mas beleza, se mudar de ideia eu guardo o link aqui.",
          decision: "suspicious",
          memoryText: "Gabriel descartou inicialmente o valor das fontes públicas de Lucas.",
          memoryKind: "conflict",
          conflictText: "Desvalorização da pesquisa universitária",
        },
      ],
    },
    {
      id: "research",
      label: "Descoberta no cache",
      prompt:
        "Encontrei uma referência interessante em um documento acadêmico espelhado! Parece que o projeto já teve outro nome piloto antes de ir para a NEXORA.",
      choices: [
        {
          id: "lucas_res_honest",
          label: "Vamos mostrar ao professor André antes de compartilhar com qualquer jornalista.",
          responseText:
            "Faz todo sentido! O André vai bater o olho e sacar se tem ligação com os projetos antigos de documentação. Eu topo total!",
          decision: "honest",
          memoryText: "Gabriel sugeriu validar a descoberta de 2025 com o Prof. André.",
          memoryKind: "promise",
          promiseText: "Validar pistas antigas com André antes de divulgar",
          grantEvidenceId: "publicacao_antiga",
        },
        {
          id: "lucas_res_fast",
          label: "Me dá o print agora, não importa se a página já saiu do ar.",
          responseText:
            "Eu até te passo, mas se a gente não anotar a origem certinha, a Beatriz vai derrubar essa pista em dez segundos...",
          decision: "respectful",
          memoryText: "Gabriel pediu acesso rápido ao registro em cache de Lucas.",
          memoryKind: "discovery",
          grantEvidenceId: "publicacao_antiga",
        },
      ],
    },
    {
      id: "project",
      label: "Linha do tempo completa (especial)",
      requiresTrust: 60,
      prompt:
        "Agora que a gente já trocou ideia pra caramba, posso te contar com tranquilidade: salvei a cópia completa da publicação antiga antes dela sumir do índice. Se você apresentar ela aqui na conversa, eu te ajudo a fechar a cronologia inteira!",
      choices: [
        {
          id: "lucas_proj_close",
          label: "Vamos juntar 2025 com os registros de 2029 para fechar a ponta solta.",
          responseText:
            "Missão fechada! Essa é a melhor parte de investigar em dupla!",
          decision: "helpful",
          memoryText: "Gabriel e Lucas consolidaram a cronologia 2025–2029.",
          memoryKind: "shared_info",
          completeMissionId: "side_lucas_cache",
        },
      ],
    },
  ],

  beatriz: [
    {
      id: "investigation",
      label: "Verificação de fontes",
      prompt:
        "Gabriel, eu preciso confirmar a origem de cada informação antes de dar um passo. No meu trabalho, uma hipótese mal checada vira processo e destrói a credibilidade de quem realmente precisa ser ouvido.",
      choices: [
        {
          id: "beatriz_inv_honest",
          label: "Justo. Só vou dividir com você aquilo que conseguirmos comprovar em duas fontes.",
          responseText:
            "É isso que eu precisava ouvir. Muita gente tenta me usar como atalho de pressão. Como você respeita checagem, vou compartilhar o resumo do envelope que chegou na minha redação.",
          decision: "honest",
          memoryText: "Gabriel firmou compromisso ético de dupla checagem com Beatriz.",
          memoryKind: "promise",
          promiseText: "Confirmar toda pista em duas fontes antes de publicação",
          grantEvidenceId: "dossie_anonimo",
          unlockChapter: 4,
        },
        {
          id: "beatriz_inv_lie",
          label: "Tenho certeza absoluta de que a diretoria inteira fraudou o sistema. Publica logo.",
          responseText:
            "Certeza sem prova não entra no meu caderno, Gabriel. Se você está inventando ou inflando fato, encerra nossa troca por aqui.",
          decision: "false_information",
          memoryText: "Gabriel pressionou Beatriz para publicar acusação não verificada.",
          memoryKind: "conflict",
          conflictText: "Tentativa de publicação sem checagem documental",
          grantEvidenceId: "dossie_anonimo",
          unlockChapter: 4,
        },
      ],
    },
    {
      id: "company",
      label: "Cobertura sobre a NEXORA",
      prompt:
        "Estou acompanhando as informações públicas da NEXORA há oito meses. As notas oficiais sempre falam em eficiência e automação, mas nunca explicam por que os protocolos de auditoria passaram por revisão silenciosa.",
      choices: [
        {
          id: "beatriz_comp_ask",
          label: "E você já deu espaço de resposta para eles?",
          responseText:
            "Enviei pedido formal ao setor de operações e recebi uma nota genérica do Eduardo. Isso não prova culpa, mas confirma que existe resistência em detalhar datas.",
          decision: "respectful",
          memoryText: "Beatriz compartilhou que Eduardo respondeu com nota evasiva à imprensa.",
          memoryKind: "shared_info",
        },
      ],
    },
    {
      id: "source",
      label: "Pista anônima (especial)",
      requiresTrust: 60,
      prompt:
        "Uma fonte anônima não é suficiente para confirmar uma notícia — por isso eu segurei esse assunto semanas. Mas se você tem o Envelope Anônimo registrado na sua investigação, podemos compará-lo com a documentação técnica.",
      choices: [
        {
          id: "beatriz_src_check",
          label: "Vamos verificar cada data desse envelope contra os relatórios oficiais.",
          responseText:
            "Perfeito. Se bater em duas pontas independentes, ninguém consegue desacreditar o nosso registro.",
          decision: "helpful",
          memoryText: "Gabriel e Beatriz iniciaram a verificação cruzada do Envelope Anônimo.",
          memoryKind: "shared_info",
          completeMissionId: "side_beatriz_checagem",
        },
      ],
    },
  ],

  andre: [
    {
      id: "documents",
      label: "Como interpretar os documentos",
      prompt:
        "Sente-se, Gabriel. Compare as versões e procure diferenças verificáveis: não apenas o texto principal, mas metadados, numeração de lote, assinatura de revisão e ausência de anexos.",
      choices: [
        {
          id: "andre_doc_learn",
          label: "Faz sentido, professor. Vou revisar primeiro a estrutura antes de tirar conclusões.",
          responseText:
            "Muito bem. Essa serenidade vai protegê-lo de armadilhas fáceis. Separei uma cópia comentada do parecer do Memória-04 para lhe servir de guia de comparação.",
          decision: "honest",
          memoryText: "Gabriel seguiu a orientação metodológica do Prof. André.",
          memoryKind: "discovery",
          grantEvidenceId: "parecer_memoria04",
        },
        {
          id: "andre_doc_rush",
          label: "Não temos tempo para teoria agora, preciso achar o responsável rápido.",
          responseText:
            "Pressa e rigor raramente caminham juntos. Entendo sua urgência, mas o caminho mais curto para o erro é ignorar a leitura paciente da evidência.",
          decision: "suspicious",
          memoryText: "Gabriel demonstrou impaciência diante da análise metodológica de André.",
          memoryKind: "conflict",
          conflictText: "Divergência sobre o ritmo da investigação",
          grantEvidenceId: "parecer_memoria04",
        },
      ],
    },
    {
      id: "history",
      label: "Projetos documentais antigos",
      prompt:
        "Projetos antigos podem ajudar a compreender o contexto. Há alguns anos, houve uma iniciativa parecida que falhou não por má-fé inicial, mas por pressa em encerrar auditorias inconvenientes.",
      choices: [
        {
          id: "andre_hist_reflect",
          label: "Então o problema pode ser tanto técnico quanto de governança?",
          responseText:
            "Exatamente, Gabriel. Você captou a essência. Uma hipótese amadurece quando contempla pessoas, prazos e sistemas ao mesmo tempo.",
          decision: "helpful",
          memoryText: "Gabriel compreendeu a relação entre técnica e governança apresentada por André.",
          memoryKind: "shared_info",
        },
      ],
    },
    {
      id: "evidence",
      label: "Precedente histórico (especial)",
      requiresTrust: 60,
      prompt:
        "Uma hipótese não deve ser confundida com uma evidência. Porque você respeitou esse princípio, quero ajudá-lo a conectar os pontos: apresente o Parecer do Projeto Memória-04 e eu lhe mostrarei como o padrão se repete no ARQUIVO.",
      choices: [
        {
          id: "andre_ev_close",
          label: "Obrigado por orientar toda essa leitura, professor. Vou preservar cada evidência.",
          responseText:
            "É esse o papel de quem documenta a história: garantir que o último registro permaneça íntegro para quem vier depois.",
          decision: "respectful",
          memoryText: "André concluiu a mentoria sobre o precedente documental Memória-04.",
          memoryKind: "decision",
          completeMissionId: "side_andre_memoria",
        },
      ],
    },
  ],

  eduardo: [
    {
      id: "operations",
      label: "Procedimentos operacionais",
      prompt:
        "As operações seguem os procedimentos da empresa, Gabriel. Se você está percorrendo andares fazendo perguntas soltas, deveria ao menos entender a pressão real de manter o projeto ARQUIVO em funcionamento.",
      choices: [
        {
          id: "eduardo_op_strategic",
          label: "Entendo a pressão de entrega. Só preciso entender por que uma cópia ficou fora do índice.",
          responseText:
            "Direto e realista. Prefiro conversar assim do que com discursos idealistas. Guardei referência a um documento de operações — analise antes de tirar conclusões apressadas.",
          decision: "honest",
          memoryText: "Gabriel reconheceu a pressão operacional mantendo foco na divergência documental.",
          memoryKind: "decision",
          grantEvidenceId: "copia_ausente",
          unlockChapter: 5,
        },
        {
          id: "eduardo_op_attack",
          label: "Você está segurando um documento para se proteger da auditoria, Eduardo.",
          responseText:
            "Cuidado com o que afirma sem provas dentro desta sala. Minha obrigação é a continuidade do projeto. Se quiser cooperação, traga respeito e argumentos sólidos.",
          decision: "disrespectful",
          memoryText: "Gabriel acusou Eduardo diretamente de ocultação de documentos.",
          memoryKind: "conflict",
          conflictText: "Confronto aberto no setor de Operações",
          grantEvidenceId: "copia_ausente",
          unlockChapter: 5,
        },
      ],
    },
    {
      id: "project",
      label: "Continuidade do ARQUIVO",
      prompt:
        "O projeto está passando por uma avaliação executiva. Paralisar tudo por ruído interno custaria contratos, empregos e credibilidade da equipe inteira.",
      choices: [
        {
          id: "eduardo_proj_balance",
          label: "Corrigir o registro oficial preserva o projeto melhor do que esconder uma falha.",
          responseText:
            "Talvez você tenha razão no longo prazo. Preciso reconhecer que um registro transparente protege mais do que uma omissão silenciosa.",
          decision: "helpful",
          memoryText: "Gabriel argumentou que transparência protege a continuidade do ARQUIVO.",
          memoryKind: "shared_info",
        },
        {
          id: "eduardo_proj_bluff",
          label: "Helena já pediu sua saída por causa da falta de documentos.",
          responseText:
            "Se a Helena quisesse isso, ela teria me chamado na sala dela, não mandado recado por você. Não desperdice meu tempo com blefe.",
          decision: "false_information",
          memoryText: "Gabriel tentou blefar sobre uma decisão de Helena com Eduardo.",
          memoryKind: "conflict",
          conflictText: "Blefe não confirmado no setor de Operações",
        },
      ],
    },
    {
      id: "records",
      label: "Cópia ausente (especial)",
      requiresTrust: 60,
      prompt:
        "Já que chegamos até aqui sem perder o foco: os registros precisam ser analisados pelos responsáveis — e por isso mantive uma cópia de segurança quando o protocolo oficial ficou incompleto. Apresente a Cópia do Documento Ausente na conversa se quiser formalizar o desfecho.",
      choices: [
        {
          id: "eduardo_rec_close",
          label: "Vamos entregar o documento completo ao protocolo oficial para encerrar a divergência.",
          responseText:
            "Feito. Assim o ARQUIVO continua de pé — e desta vez com a história inteira registrada.",
          decision: "respectful",
          memoryText: "Eduardo concordou em formalizar a entrega da cópia ausente.",
          memoryKind: "decision",
          completeMissionId: "side_eduardo_copia",
        },
      ],
    },
  ],
};
