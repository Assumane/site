import { QueryClient } from '@tanstack/react-query';


export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			retry: 1,
			// staleTime define a "janela incremental" do Auto Refresh: dados
			// obtidos há menos de 15s são considerados frescos e NÃO são
			// re-requisitados pelo poll de fundo (refetchQueries stale:true).
			// As subscrições em tempo real continuam a aplicar alterações
			// imediatas registo-a-registo, pelo que o utilizador vê sempre
			// dados actualizados sem pedidos redundantes.
			staleTime: 15000,
		},
	},
});