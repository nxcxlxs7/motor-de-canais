// Animações do efeito "animacao" do vídeo de mapa (tela cheia, etapas presas aos marcadores da narração).
// No projeto de onde o motor de mapa veio, cada episódio tinha a sua em código; aqui só entram peças genéricas
// (a regra da casa: um vídeo é um roteiro.json). O nome usado no roteiro ("nome") aponta para o componente.
import type {ItemC} from './tipos';

export type PropsAnimacaoMapa = {t: number; de: number; itens: ItemC[]};

// O motor/lib/mapa.mjs lê os nomes deste objeto (um por linha, `nome: Componente,`) para o compilar avisar o nome
// que não existe: sem isso, a animação some do vídeo sem aviso e o mapa aparece no lugar.
export const ANIMACOES_MAPA: Record<string, React.FC<PropsAnimacaoMapa>> = {};
