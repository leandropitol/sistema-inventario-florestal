// router.tsx
// Roteador caseiro e minimalista — o site tem só 4 rotas fixas, sem
// parâmetros nem aninhamento, então uma dependência inteira (react-router)
// seria peso desnecessário. Usa History API (pushState/popstate) pra URLs
// de verdade (compartilháveis, com botão voltar funcionando).

import { createContext, useContext, useEffect, useState } from 'react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';

interface RotaContexto {
  rota: string;
  navegar: (destino: string) => void;
}

const RotaContext = createContext<RotaContexto | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [rota, setRota] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const aoNavegarHistorico = () => setRota(window.location.pathname || '/');
    window.addEventListener('popstate', aoNavegarHistorico);
    return () => window.removeEventListener('popstate', aoNavegarHistorico);
  }, []);

  const navegar = (destino: string) => {
    if (destino !== window.location.pathname) {
      window.history.pushState({}, '', destino);
      setRota(destino);
    }
    window.scrollTo({ top: 0 });
  };

  return <RotaContext.Provider value={{ rota, navegar }}>{children}</RotaContext.Provider>;
}

/** Rota atual (pathname) + função de navegação. */
export function useRota(): RotaContexto {
  const ctx = useContext(RotaContext);
  if (!ctx) throw new Error('useRota deve ser usado dentro de <RouterProvider>');
  return ctx;
}

interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
}

/** Link interno — navega via History API em vez de recarregar a página. */
export function Link({ to, onClick, children, ...resto }: LinkProps) {
  const { navegar } = useRota();
  return (
    <a
      href={to}
      onClick={(e) => {
        // Deixa clique com modificador (nova aba, etc.) ter o comportamento nativo
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navegar(to);
        onClick?.(e);
      }}
      {...resto}
    >
      {children}
    </a>
  );
}
