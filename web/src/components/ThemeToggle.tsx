import { useTheme } from '../lib/theme';

/** Alterna entre tema claro/escuro. Estado vem de ThemeProvider (lib/theme.tsx). */
export default function ThemeToggle() {
  const [tema, setTema] = useTheme();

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
