import { CONTATO } from '../lib/contatos';

interface Canal {
  icone: string;
  rotulo: string;
  valor: string;
  href: string;
}

const CANAIS: Canal[] = [
  { icone: '💼', rotulo: 'LinkedIn', valor: 'linkedin.com/in/leandropitol', href: CONTATO.linkedin },
  { icone: '💻', rotulo: 'GitHub', valor: 'github.com/leandropitol', href: CONTATO.github },
  { icone: '✉️', rotulo: 'E-mail (trabalho)', valor: CONTATO.emailTrabalho, href: `mailto:${CONTATO.emailTrabalho}` },
  { icone: '✉️', rotulo: 'E-mail (pessoal)', valor: CONTATO.emailPessoal, href: `mailto:${CONTATO.emailPessoal}` },
  {
    icone: '💬',
    rotulo: 'WhatsApp',
    valor: CONTATO.whatsappExibicao,
    href: `https://wa.me/${CONTATO.whatsappWa}`,
  },
];

export default function ContatoPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="card p-5 flex flex-col gap-2">
        <h1 className="text-lg font-semibold">Contato</h1>
        <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
          Sou {CONTATO.nome}, engenheiro florestal e autor deste projeto. Ideias, dúvidas sobre
          metodologia, bugs, pedidos de funcionalidade — qualquer um dos canais abaixo chega até
          mim.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CANAIS.map((canal) => (
          <a
            key={canal.rotulo}
            href={canal.href}
            target={canal.href.startsWith('http') ? '_blank' : undefined}
            rel={canal.href.startsWith('http') ? 'noopener noreferrer' : undefined}
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.9rem',
              padding: '1rem 1.1rem',
              textDecoration: 'none',
              color: 'var(--cor-texto)',
            }}
          >
            <span style={{ fontSize: '1.6rem', lineHeight: 1 }}>{canal.icone}</span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{canal.rotulo}</span>
              <span className="text-sm" style={{ color: 'var(--cor-texto-suave)', wordBreak: 'break-word' }}>
                {canal.valor}
              </span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
