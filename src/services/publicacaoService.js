/**
 * Configuração de Publicação (/api/admin/publicacao, LIZARDS-64): quais municípios
 * entram quando a Gold é (re)publicada, e o botão de limpar a Gold por completo pra
 * reprocessar do zero pela tela de Lotes e Pipeline. Só o perfil Administrador
 * (permissão publicacao:configurar).
 */

import { apiFetch } from './http'

async function lerJson(resp, falha) {
  if (!resp.ok) {
    const data = await resp.json().catch(() => null)
    throw new Error(data?.erro || `${falha}: ${resp.statusText}`)
  }
  return resp.status === 204 ? null : resp.json()
}

export async function listarMunicipiosPublicacao() {
  return lerJson(await apiFetch('/api/admin/publicacao/municipios'), 'Falha ao carregar os municípios')
}

export async function salvarSelecaoMunicipios(selecao) {
  await lerJson(
    await apiFetch('/api/admin/publicacao/municipios', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(selecao),
    }),
    'Falha ao salvar a seleção de municípios',
  )
}

/**
 * Dispara a limpeza da Gold em segundo plano (202 Accepted imediato) e devolve o
 * progresso inicial - quem chama acompanha o andamento real via
 * {@link obterStatusLimpezaGold}, chamado em polling (padrão já usado na migração para
 * a Gold em LotesView.vue).
 */
export async function limparGold() {
  return lerJson(
    await apiFetch('/api/admin/publicacao/limpar-gold', { method: 'POST' }),
    'Falha ao limpar a Gold',
  )
}

export async function obterStatusLimpezaGold() {
  return lerJson(
    await apiFetch('/api/admin/publicacao/limpar-gold/status'),
    'Falha ao consultar o progresso da limpeza da Gold',
  )
}
