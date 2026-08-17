// theme.tsx
// Estado do tema claro/escuro elevado a um context — extraído de
// ThemeToggle.tsx pra que outros componentes (ex.: Logo) também saibam
// qual tema está ativo, sem duplicar a lógica de leitura/persistência.

import { createContext, useContext, useEffect, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

export type Tema = 'claro' | 'escuro';

function lerTemaAtual(): Tema {
  return document.documentElement.getAttribute('data-theme') === 'escuro' ? 'escuro' : 'claro';
}

const TemaContext = createContext<[Tema, Dispatch<SetStateAction<Tema>>] | null>(null);

/** Provedor único do estado de tema — envolve toda a árvore em App.tsx. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(lerTemaAtual);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
    try {
      localStorage.setItem('tema', tema);
    } catch {
      /* localStorage indisponível — tudo bem, só não persiste */
    }
  }, [tema]);

  return <TemaContext.Provider value={[tema, setTema]}>{children}</TemaContext.Provider>;
}

/** Tema atual + setter. Deve ser usado dentro de um `<ThemeProvider>`. */
export function useTheme(): [Tema, Dispatch<SetStateAction<Tema>>] {
  const ctx = useContext(TemaContext);
  if (!ctx) throw new Error('useTheme deve ser usado dentro de <ThemeProvider>');
  return ctx;
}
