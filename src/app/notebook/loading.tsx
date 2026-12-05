import { NotebookSplash } from '@/components/notebook/NotebookSplash';

/**
 * Carregando o Sonnet: a mesma abertura que a página desenha enquanto confere o acesso.
 * Sem isto vale o app/loading.tsx do site, e se o navegador hidratar antes de o código
 * do Sonnet chegar ele troca a abertura pela tela genérica e o React acusa a diferença.
 */
export default function NotebookLoading() {
  return (
    <div className="nb-app">
      <NotebookSplash />
    </div>
  );
}
