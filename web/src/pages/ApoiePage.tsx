import { APOIO, CONTATO } from '../lib/contatos';
import CopyableField from '../components/CopyableField';
import QrCode from '../components/QrCode';

interface Canal {
  titulo: string;
  icone: string;
  descricao: string;
  valor: string;
}

const CANAIS: Canal[] = [
  {
    titulo: 'PIX',
    icone: '🇧🇷',
    descricao: 'Chave aleatória',
    valor: APOIO.pix,
  },
  {
    titulo: 'Bitcoin (BTC)',
    icone: '₿',
    descricao: 'Endereço on-chain (SegWit)',
    valor: APOIO.btc,
  },
  {
    titulo: 'USDT',
    icone: '💵',
    descricao: 'Endereço (rede compatível com EVM)',
    valor: APOIO.usdt,
  },
];

export default function ApoiePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="card p-5 flex flex-col gap-2">
        <h1 className="text-lg font-semibold">Apoie o Projeto</h1>
        <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
          O Inventário Florestal Online é grátis, sem anúncios e sem cadastro — e vai continuar
          assim. Se essa ferramenta te economizou trabalho e você quiser ajudar a manter o projeto
          no ar e em desenvolvimento, qualquer contribuição é bem-vinda, no valor que fizer
          sentido pra você.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CANAIS.map((canal) => (
          <div key={canal.titulo} className="card p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span style={{ fontSize: '1.3rem' }}>{canal.icone}</span>
              <h2 className="text-sm font-semibold">{canal.titulo}</h2>
            </div>
            <p className="text-xs" style={{ color: 'var(--cor-texto-suave)' }}>
              {canal.descricao}
            </p>
            <div className="flex items-start gap-4 flex-wrap">
              <QrCode valor={canal.valor} />
              <div className="flex-1" style={{ minWidth: 180 }}>
                <CopyableField valor={canal.valor} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-center" style={{ color: 'var(--cor-texto-suave)' }}>
        Dúvida sobre alguma das formas de apoio? Chama no WhatsApp ({CONTATO.whatsappExibicao}) ou
        e-mail ({CONTATO.emailPessoal}).
      </p>
    </div>
  );
}
