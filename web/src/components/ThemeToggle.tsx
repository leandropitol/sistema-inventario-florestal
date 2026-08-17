import { useEffect, useState } from 'react';

type Tema = 'claro' | 'escuro';

function lerTemaAtual(): Tema {
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'escuro' ? 'escuro' : 'claro';
}

/** Alterna entre tema claro/escuro, persistindo em localStorage (ver script anti-flash em index.html). */
export default function ThemeToggle() {
  const [tema, setTema] = useState<Tema>(lerTemaAtual);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
    try {
      localStorage.setItem('tema', tema);
    } catch {
      /* localStorage indisponível — tudo bem, só não persiste */
    }
  }, [tema]);

  return (
    <button
      type="button"
      onClick={() => setTema((t) => (t === 'claro' ? 'escuro' : 'claro'))}
      aria-label="Alternar tema"
      title="Alternar tema claro/escuro"
      className="btn btn-secondary"
      style={{ padding: '0.5rem 0.7rem' }}
    >
      {tema === 'claro' ? '🌙' : '☀️'}
    </button>
  );
}
