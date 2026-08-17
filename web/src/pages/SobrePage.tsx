import { CONTATO } from '../lib/contatos';
import { Link } from '../router';

interface Etapa {
  titulo: string;
  formula?: string;
  texto: string;
}

const PIPELINE: Etapa[] = [
  {
    titulo: '1. DAP e área basal',
    formula: 'DAP = CAP / π          g = π · DAP² / 40000',
    texto:
      'A circunferência à altura do peito (CAP, medida em campo com fita métrica) é convertida ' +
      'em diâmetro (DAP). A área seccional g é a área do círculo de tronco naquele ponto, em m².',
  },
  {
    titulo: '2. Modelo hipsométrico',
    texto:
      'Com as árvores que tiveram altura medida em campo, o sistema ajusta 4 modelos clássicos ' +
      'de relação hipsométrica (altura × diâmetro) por regressão linear simples:',
  },
  {
    titulo: '3. Estimativa de altura',
    texto:
      'O modelo com maior R² (ou o que você escolher manualmente) é usado para estimar a altura ' +
      'das árvores que não tiveram medição direta — a árvore em si continua usando a altura ' +
      'medida sempre que ela existir.',
  },
  {
    titulo: '4. Polinômio de afilamento (taper)',
    formula: 'y = b0 + b1·x + b2·x² + b3·x³ + b4·x⁴ + b5·x⁵',
    texto:
      'Descreve como o diâmetro do tronco diminui da base para o topo. y = di/DAP (diâmetro ' +
      'relativo numa seção) e x = hi/h (altura relativa daquela seção). Os coeficientes b0..b5 ' +
      'podem ser os padrão (ajustados previamente para Pinus) ou recalculados a partir dos seus ' +
      'próprios dados de cubagem rigorosa, por mínimos quadrados.',
  },
  {
    titulo: '5. Volume (integração analítica)',
    formula: 'V = π/40000 · DAP² · ∫ (Σ bʹn·hⁿ)² dh',
    texto:
      'Em vez de aproximar o volume por seções (Smalian), o sistema integra analiticamente o ' +
      'quadrado do polinômio de afilamento ao longo do fuste — o resultado é o volume exato para ' +
      'o polinômio ajustado, sem erro de discretização.',
  },
  {
    titulo: '6. Sortimentos',
    texto:
      'A partir do topo do toco, o fuste é dividido em toras de S1 (padrão: diâmetro de ponta ' +
      'fina ≥ 13 cm, 2,3 m de comprimento) enquanto o diâmetro permitir; depois toretes de S2 ' +
      '(padrão: ≥ 8 cm, 3,3 m); o volume restante entra como "Finas". Todos os limites são ' +
      'configuráveis na etapa de Parâmetros.',
  },
];

const MODELOS_HIPSO = [
  'h = b0 + b1·ln(d)',
  'h = b0 + b1·d²',
  'h = b0 + b1·(1/d)',
  'ln(h) = b0 + b1·ln(d)',
];

const PASSOS_USO: Array<{ titulo: string; texto: string }> = [
  {
    titulo: 'Dados de Entrada',
    texto:
      'Envie a planilha de campo (.xlsx) com Parcela, Árvore e CAP — h é opcional por árvore. ' +
      'Se tiver feito cubagem rigorosa, envie também os dados de seção (opcional).',
  },
  {
    titulo: 'Parâmetros',
    texto:
      'Ajuste a área da parcela, o desenho dos sortimentos (S1/S2), o modelo hipsométrico e os ' +
      'coeficientes de afilamento — ou deixe tudo no automático/padrão.',
  },
  {
    titulo: 'Processar',
    texto: 'Um clique roda o pipeline inteiro no seu navegador — o log mostra cada etapa em tempo real.',
  },
  {
    titulo: 'Resultados e exportação',
    texto:
      'Cards com as estatísticas globais, resumo por parcela na tela, e exportação para Excel ' +
      '(5 abas, no mesmo formato que uma planilha de inventário tradicional) ou um relatório ' +
      'técnico em Word.',
  },
];

export default function SobrePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="card p-5 flex flex-col gap-3">
        <h1 className="text-lg font-semibold">Sobre o Projeto</h1>
        <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
          O Inventário Florestal Online nasceu para substituir uma planilha de Excel que fazia
          esse mesmo processamento manualmente. É voltado a povoamentos de <em>Pinus</em> com
          cubagem rigorosa, mas a lógica (hipsometria, afilamento, sortimentos) é a mesma usada em
          inventário florestal de um modo geral. Todo o cálculo roda no seu navegador — nenhum
          dado de campo é enviado a servidor algum.
        </p>
        <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
          Existe também uma versão desktop (Windows) com a mesma lógica de cálculo, para uso
          offline em campo.
        </p>
      </div>

      <div className="card p-5 flex flex-col gap-4">
        <h2 className="text-base font-semibold">Pipeline matemático</h2>
        {PIPELINE.map((etapa) => (
          <div key={etapa.titulo} className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--verde-escuro)' }}>
              {etapa.titulo}
            </h3>
            {etapa.formula && (
              <code
                className="text-xs sm:text-sm"
                style={{
                  background: 'var(--cor-superficie-alt)',
                  border: '1px solid var(--cor-borda)',
                  borderRadius: '0.5rem',
                  padding: '0.5rem 0.7rem',
                  overflowX: 'auto',
                  display: 'block',
                }}
              >
                {etapa.formula}
              </code>
            )}
            <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
              {etapa.texto}
            </p>
            {etapa.titulo.startsWith('2.') && (
              <ul className="text-sm flex flex-col gap-0.5" style={{ color: 'var(--cor-texto-suave)' }}>
                {MODELOS_HIPSO.map((m) => (
                  <li key={m}>
                    <code>{m}</code>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="card p-5 flex flex-col gap-4">
        <h2 className="text-base font-semibold">Como usar (manual rápido)</h2>
        {PASSOS_USO.map((passo, i) => (
          <div key={passo.titulo} className="flex items-start gap-3">
            <span className="step-numero" style={{ marginTop: '0.1rem' }}>
              {i + 1}
            </span>
            <div>
              <h3 className="text-sm font-semibold">{passo.titulo}</h3>
              <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
                {passo.texto}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5 flex flex-col gap-2">
        <h2 className="text-base font-semibold">Contribua com a ideia</h2>
        <p className="text-sm" style={{ color: 'var(--cor-texto-suave)' }}>
          Este projeto é feito e mantido por uma pessoa só, e a metodologia certamente tem espaço
          para melhorar. Se você é engenheiro(a) florestal, técnico(a) ou trabalha com inventário
          e viu algo que pode ser ajustado — um modelo hipsométrico faltando, um sortimento que
          poderia ser mais flexível, uma referência bibliográfica que embase melhor algum
          coeficiente — sua opinião tem peso real aqui. Sugestões, correções, reclamações e pedidos
          de funcionalidade são todos bem-vindos.
        </p>
        <p className="text-sm">
          Fale comigo pela página de{' '}
          <Link to="/contato" style={{ color: 'var(--verde-escuro)', fontWeight: 600 }}>
            Contato
          </Link>{' '}
          ou diretamente por e-mail ({CONTATO.emailPessoal}) ou WhatsApp ({CONTATO.whatsappExibicao}).
        </p>
      </div>
    </div>
  );
}
