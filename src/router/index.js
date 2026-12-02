import { createRouter, createWebHistory } from 'vue-router'
import InicioView from '../components/InicioView.vue'
import CadastroFontes from '../components/CadastroFontes.vue'
import QuarentenaView from '../components/QuarentenaView.vue'
import LotesView from '../components/LotesView.vue'
import ConjuntosView from '../components/ConjuntosView.vue'
import GoldView from '../components/GoldView.vue'
import IndicadoresView from '../components/IndicadoresView.vue'
import ConjuntosDadosView from '../components/ConjuntosDadosView.vue'
import UsuariosView from '../components/UsuariosView.vue'
import ControleAcessoView from '../components/ControleAcessoView.vue'
import ConfiguracaoPublicacaoView from '../components/ConfiguracaoPublicacaoView.vue'
import PerfisAcessoView from '../components/PerfisAcessoView.vue'
import MatrizAcessoView from '../components/MatrizAcessoView.vue'
import DocumentacaoApiView from '../components/DocumentacaoApiView.vue'
import AuditoriaView from '../components/AuditoriaView.vue'
import SemAcessoView from '../components/SemAcessoView.vue'
import MinhaContaView from '../components/MinhaContaView.vue'
import { temPermissao } from '../auth/autenticacao'
import { PERMISSOES } from '../auth/permissoes'

// Rotas ativas do DataGIS:
// - /: tela inicial (dashboard) com favoritos e atalhos; qualquer usuário logado abre
// - /fontes: Cadastro e execução de fontes
// - /lotes: Gestão de lotes, pipeline e liberação All-or-Nothing
// - /quarentena: Triagem, auditoria e resolução de inconsistências (Fase 3)
// - /conjuntos-dados/:fonteId: comparação Bronze/Silver/Quarentena linha a linha
//   (não confundir com /conjuntos, que é cadastro de cobertura territorial)
// - /indicadores: consulta dos dados finais em tabela, por município e por imóvel
// - /auditoria: log de auditoria das ações (somente leitura)
// - /admin/controle-acesso: painel da Administração, com atalho pras telas abaixo
// - /admin/usuarios: cadastro de usuários e atribuição de perfis/permissões
// - /admin/perfis e /admin/matriz-acesso: consulta (só leitura) de perfis e permissões
// - /admin/publicacao: recorte de municípios da Gold (demonstração) e limpar a Gold
// - /admin/documentacao-api: documentação da API externa (/api/externo/v1), com token
// - /minha-conta: os dados do próprio usuário (troca nome e senha); qualquer usuário logado
//
// meta.permissao = role de permissão exigida pra abrir a tela (mesmo código do backend).
// meta.titulo = nome da tela na Matriz de Acesso (que lista as telas de cada permissão).
// A ordem da lista também define pra onde vai quem abre uma tela sem permissão: a primeira
// tela que o usuário pode abrir.
const routes = [
  { path: '/', name: 'inicio', component: InicioView },
  {
    path: '/fontes',
    name: 'fontes',
    component: CadastroFontes,
    meta: { permissao: PERMISSOES.FONTE_VISUALIZAR, titulo: 'Cadastro de Fontes' },
  },
  {
    path: '/lotes',
    name: 'lotes',
    component: LotesView,
    meta: { permissao: PERMISSOES.LOTE_VISUALIZAR, titulo: 'Lotes e Pipeline' },
  },
  {
    path: '/quarentena',
    name: 'quarentena',
    component: QuarentenaView,
    meta: { permissao: PERMISSOES.QUARENTENA_VISUALIZAR, titulo: 'Quarentena e Qualidade' },
  },
  {
    path: '/conjuntos',
    name: 'conjuntos',
    component: ConjuntosView,
    meta: { permissao: PERMISSOES.CONJUNTO_VISUALIZAR, titulo: 'Indicadores e Resultados (mapa)' },
  },
  {
    path: '/conjuntos-dados/:fonteId',
    name: 'conjuntos-dados',
    component: ConjuntosDadosView,
    meta: { permissao: PERMISSOES.DADOS_VISUALIZAR, titulo: 'Conjunto de Dados (aberto pelo Cadastro de Fontes)' },
  },
  {
    path: '/gold',
    name: 'gold',
    component: GoldView,
    meta: { permissao: PERMISSOES.INDICADOR_VISUALIZAR, titulo: 'Gold (publicação)' },
  },
  {
    path: '/indicadores',
    name: 'indicadores',
    component: IndicadoresView,
    meta: { permissao: PERMISSOES.INDICADOR_VISUALIZAR, titulo: 'Indicadores e Resultados (tabela)' },
  },
  {
    path: '/auditoria',
    name: 'auditoria',
    component: AuditoriaView,
    meta: { permissao: PERMISSOES.AUDITORIA_VISUALIZAR, titulo: 'Logs de Auditoria' },
  },
  {
    path: '/admin/controle-acesso',
    name: 'controle-acesso',
    component: ControleAcessoView,
    meta: { permissao: PERMISSOES.USUARIO_GERENCIAR, titulo: 'Administração' },
  },
  {
    path: '/admin/usuarios',
    name: 'usuarios',
    component: UsuariosView,
    meta: { permissao: PERMISSOES.USUARIO_GERENCIAR, titulo: 'Usuários' },
  },
  {
    path: '/admin/perfis',
    name: 'perfis',
    component: PerfisAcessoView,
    meta: { permissao: PERMISSOES.USUARIO_GERENCIAR, titulo: 'Perfis' },
  },
  {
    path: '/admin/matriz-acesso',
    name: 'matriz-acesso',
    component: MatrizAcessoView,
    meta: { permissao: PERMISSOES.USUARIO_GERENCIAR, titulo: 'Matriz de Acesso' },
  },
  {
    path: '/admin/publicacao',
    name: 'configuracao-publicacao',
    component: ConfiguracaoPublicacaoView,
    meta: { permissao: PERMISSOES.PUBLICACAO_CONFIGURAR, titulo: 'Configuração de Publicação' },
  },
  {
    path: '/admin/documentacao-api',
    name: 'documentacao-api',
    component: DocumentacaoApiView,
    meta: { permissao: PERMISSOES.USUARIO_GERENCIAR, titulo: 'Documentação da API Externa' },
  },
  { path: '/minha-conta', name: 'minha-conta', component: MinhaContaView },
  { path: '/sem-acesso', name: 'sem-acesso', component: SemAcessoView },
]

function primeiraRotaPermitida() {
  const rota = routes.find((r) => r.meta?.permissao && !r.path.includes(':') && temPermissao(r.meta.permissao))
  return rota ? rota.path : '/sem-acesso'
}

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Tela sem permissão: manda pra primeira tela permitida (ou pra "sem acesso"), em vez de
// abrir uma página que só ia mostrar erro 403 em todas as chamadas.
router.beforeEach((destino) => {
  if (destino.meta.permissao && !temPermissao(destino.meta.permissao)) {
    return primeiraRotaPermitida()
  }
  return true
})

export default router