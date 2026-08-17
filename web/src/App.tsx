import { ThemeProvider } from './lib/theme';
import { RouterProvider, useRota } from './router';
import Header from './components/Header';
import Footer from './components/Footer';
import CalculadoraPage from './pages/CalculadoraPage';
import SobrePage from './pages/SobrePage';
import ContatoPage from './pages/ContatoPage';
import ApoiePage from './pages/ApoiePage';

function Pagina() {
  const { rota } = useRota();
  switch (rota) {
    case '/sobre':
      return <SobrePage />;
    case '/contato':
      return <ContatoPage />;
    case '/apoie':
      return <ApoiePage />;
    default:
      return <CalculadoraPage />;
  }
}

function AppShell() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6">
        <Pagina />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </ThemeProvider>
  );
}
