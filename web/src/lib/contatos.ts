// contatos.ts
// Fonte única dos dados de contato e apoio — usados pelo rodapé, pela
// página Contato e pela página Apoie o Projeto, sem duplicar strings.

export const CONTATO = {
  nome: 'Leandro Pitol',
  linkedin: 'https://www.linkedin.com/in/leandropitol',
  github: 'https://github.com/leandropitol',
  emailTrabalho: 'leandropitol@resinasjardim.com',
  emailPessoal: 'leandropitol.lp@gmail.com',
  /** Formatado para exibição. */
  whatsappExibicao: '+55 51 99700-8471',
  /** Só dígitos, com código do país — formato exigido pelo link wa.me. */
  whatsappWa: '5551997008471',
} as const;

export const APOIO = {
  pix: '0716c2ba-0846-4449-a970-bd7006b0f9a7',
  btc: 'bc1qnj4wmg8tvvrwghkw43mx2txeattjsjw4v3v2yz',
  usdt: '0xfa97782F18Ac6B2B3468DeeB67f04b13A1D37850',
} as const;
