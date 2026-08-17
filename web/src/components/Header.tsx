import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { Link, useRota } from '../router';

const ITENS_NAV: Array<{ to: string; rotulo: string }> = [
  { to: '/', rotulo: 'Calculadora' },
  { to: '/sobre', rotulo: 'Sobre o Projeto' },
  { to: '/contato', rotulo: 'Contato' },
  { to: '/apoie', rotulo: 'Apoie o Projeto' },
];

export default function Header() {
  const { rota } = useRota();

  return (
    <header
      className="sticky top-0 z-10"
      style={{ background: 'var(--verde-escuro)', color: '#fff' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 py-2.5">
        <Link to="/" aria-label="Inventário Florestal — página inicial" className="flex items-center shrink-0">
          <Logo className="h-9 sm:h-11 w-auto" />
        </Link>

        <nav className="flex flex-wrap items-center gap-1 text-sm order-3 sm:order-2 basis-full sm:basis-auto">
          {ITENS_NAV.map((item) => (
            <Link key={item.to} to={item.to} className="nav-link" aria-current={rota === item.to ? 'page' : undefined}>
              {item.rotulo}
            </Link>
          ))}
        </nav>

        <div className="order-2 sm:order-3">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
