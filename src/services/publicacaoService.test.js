import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buscarGeometriaMunicipiosPublicacao,
  limparGold,
  listarMunicipiosPublicacao,
  obterStatusLimpezaGold,
  salvarSelecaoMunicipios,
} from './publicacaoService'
import { apiFetch } from './http'

vi.mock('./http', () => ({ apiFetch: vi.fn() }))

afterEach(() => vi.clearAllMocks())

const resposta = (corpo, ok = true, status = 200) => ({
  ok,
  status,
  statusText: ok ? 'OK' : 'Bad Request',
  json: async () => corpo,
})

describe('publicacaoService', () => {
  it('lista os municípios da publicação', async () => {
    apiFetch.mockResolvedValue(resposta([{ codIbge: 4106902, nome: 'Curitiba' }]))

    await expect(listarMunicipiosPublicacao()).resolves.toEqual([{ codIbge: 4106902, nome: 'Curitiba' }])
    expect(apiFetch).toHaveBeenCalledWith('/api/admin/publicacao/municipios')
  })

  it('busca a geometria dos municípios na Silver (nunca na Gold) para o mapa de seleção', async () => {
    const geoJson = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { COD_NATURAL: '4106902' } }] }
    apiFetch.mockResolvedValue(resposta(geoJson))

    await expect(buscarGeometriaMunicipiosPublicacao()).resolves.toEqual(geoJson)
    expect(apiFetch).toHaveBeenCalledWith('/api/admin/publicacao/municipios/geometria')
  })

  it('salva a seleção de municípios via PUT', async () => {
    apiFetch.mockResolvedValue(resposta(null, true, 204))
    const selecao = [{ codIbge: 4106902, incluirPublicacao: false }]

    await salvarSelecaoMunicipios(selecao)

    const [url, opcoes] = apiFetch.mock.calls[0]
    expect(url).toBe('/api/admin/publicacao/municipios')
    expect(opcoes.method).toBe('PUT')
    expect(JSON.parse(opcoes.body)).toEqual(selecao)
  })

  it('propaga a mensagem de erro do backend ao salvar a seleção', async () => {
    apiFetch.mockResolvedValue(resposta({ erro: 'codIbge e obrigatorio em cada item' }, false, 400))

    await expect(salvarSelecaoMunicipios([{}])).rejects.toThrow('codIbge e obrigatorio em cada item')
  })

  it('dispara a limpeza da Gold via POST e devolve o progresso inicial (202)', async () => {
    apiFetch.mockResolvedValue(
      resposta({ fase: 'INICIANDO', tabelasProcessadas: 0, totalTabelas: 11, percentual: 0, linhasPorTabela: {}, totalLinhasRemovidas: 0 }, true, 202),
    )

    const progresso = await limparGold()

    expect(apiFetch).toHaveBeenCalledWith('/api/admin/publicacao/limpar-gold', { method: 'POST' })
    expect(progresso.fase).toBe('INICIANDO')
    expect(progresso.totalTabelas).toBe(11)
  })

  it('propaga a mensagem de erro do backend ao disparar a limpeza (ex.: publicação em andamento)', async () => {
    apiFetch.mockResolvedValue(resposta({ erro: 'Já existe uma publicação da Gold em andamento.' }, false, 409))

    await expect(limparGold()).rejects.toThrow('Já existe uma publicação da Gold em andamento.')
  })

  it('consulta o status da limpeza da Gold via GET', async () => {
    apiFetch.mockResolvedValue(
      resposta({
        fase: 'APAGANDO',
        tabelaAtual: 'gold.sobreposicao_publicada',
        tabelasProcessadas: 3,
        totalTabelas: 11,
        percentual: 27,
        linhasPorTabela: { 'gold.sobreposicao_publicada': 10 },
        totalLinhasRemovidas: 10,
      }),
    )

    const status = await obterStatusLimpezaGold()

    expect(apiFetch).toHaveBeenCalledWith('/api/admin/publicacao/limpar-gold/status')
    expect(status.fase).toBe('APAGANDO')
    expect(status.tabelaAtual).toBe('gold.sobreposicao_publicada')
    expect(status.linhasPorTabela).toEqual({ 'gold.sobreposicao_publicada': 10 })
  })
})
