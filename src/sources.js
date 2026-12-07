// Blogs e portais do Maranhao lidos pela automacao.
// Para desligar uma fonte, mude "ativo" para false.
// "verificado" indica se o feed respondeu no teste de dezembro de 2026.

export const SOURCES = [
  { nome: 'Blog do Gilberto Léda', url: 'https://gilbertoleda.com.br/feed/', ativo: true, verificado: true },
  { nome: 'Blog do Neto Ferreira', url: 'https://netoferreira.com.br/feed/', ativo: true, verificado: true },
  { nome: "Blog do Marco Aurélio D'Eça", url: 'https://www.marcoaureliodeca.com.br/feed/', ativo: true, verificado: true },
  { nome: 'Blog do Clodoaldo Corrêa', url: 'https://clodoaldocorrea.com.br/feed/', ativo: true, verificado: true },
  { nome: 'Blog do Diego Emir', url: 'https://diegoemir.com/feed/', ativo: true, verificado: true },
  { nome: 'Atual7', url: 'https://atual7.com/feed/', ativo: true, verificado: true },
  { nome: 'O Imparcial', url: 'https://oimparcial.com.br/feed/', ativo: true, verificado: true },

  // Nao responderam ao teste automatico. Ative depois de conferir o endereco do feed.
  { nome: 'Blog do Luís Cardoso', url: 'https://luiscardoso.com.br/feed/', ativo: false, verificado: false },
  { nome: 'Blog do John Cutrim', url: 'https://www.johncutrim.com/feed/', ativo: false, verificado: false },
  { nome: 'Blog do Jorge Aragão', url: 'https://www.jorgearagao.com.br/feed/', ativo: false, verificado: false }
];

// Permite trocar a lista sem mexer no codigo (ex.: testes), com JSON em SOURCES_JSON.
if (process.env.SOURCES_JSON) {
  SOURCES.splice(0, SOURCES.length, ...JSON.parse(process.env.SOURCES_JSON));
}
