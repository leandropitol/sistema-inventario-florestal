import { CONTATO } from '../lib/contatos';
import { Link } from '../router';

export default function Footer() {
  return (
    <footer style={{ borderTop: '1px solid var(--cor-borda)', background: 'var(--cor-superficie)' }}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 flex flex-col items-center gap-4">
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
          <a href={`mailto:${CONTATO.emailTrabalho}`} style={{ color: 'var(--cor-texto)' }}>
            ✉️ {CONTATO.emailTrabalho}
          </a>
          <a
            href={`https://wa.me/${CONTATO.whatsappWa}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--cor-texto)' }}
          >
            💬 {CONTATO.whatsappExibicao}
          </a>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs">
          <Link to="/sobre" style={{ color: 'var(--verde-escuro)' }}>
            Sobre o Projeto
          </Link>
          <Link to="/contato" style={{ color: 'var(--verde-escuro)' }}>
            Contato
          </Link>
          <Link to="/apoie" style={{ color: 'var(--verde-escuro)' }}>
            Apoie o Projeto
          </Link>
        </nav>

        <p className="text-center text-xs" style={{ color: 'var(--cor-texto-suave)' }}>
          Nenhum dado é enviado a servidor algum — todo o processamento acontece no seu navegador.
          <br />
          Criado por {CONTATO.nome}.
        </p>
      </div>
    </footer>
  );
}
