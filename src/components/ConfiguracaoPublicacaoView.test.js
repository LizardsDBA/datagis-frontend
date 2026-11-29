import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import ConfiguracaoPublicacaoView from './ConfiguracaoPublicacaoView.vue'
import SeletorMapaMunicipios from './SeletorMapaMunicipios.vue'
import {
  limparGold,
  listarMunicipiosPublicacao,
  obterStatusLimpezaGold,
  salvarSelecaoMunicipios,
} from '../services/publicacaoService'

vi.mock('../services/publicacaoService', () => ({
  limparGold: vi.fn(),
  listarMunicipiosPublicacao: vi.fn(),
  obterStatusLimpezaGold: vi.fn(),
  salvarSelecaoMunicipios: vi.fn(),
}))

const MUNICIPIOS = [
  { codIbge: 4106902, nome: 'Curitiba', qtdImoveis: 112, incluirPublicacao: true },
  { codIbge: 4115200, nome: 'Maringá', qtdImoveis: 1848, incluirPublicacao: true },
  { codIbge: 4100103, nome: 'Abatiá', qtdImoveis: 0, incluirPublicacao: false },
]

// SeletorMapaMunicipios tem teste próprio (SeletorMapaMunicipios.test.js); aqui só
// importa que ele recebe os municípios certos, não o mapa de verdade (Leaflet real
// chamaria a rede sem mock nenhum).
function montar() {
  return mount(ConfiguracaoPublicacaoView, {
    global: { stubs: { 'router-link': RouterLinkStub, SeletorMapaMunicipios: true } },
  })
}

describe('ConfiguracaoPublicacaoView.vue', () => {
  let wrapper

  beforeEach(() => {
    vi.clearAllMocks()
    listarMunicipiosPublicacao.mockResolvedValue(structuredClone(MUNICIPIOS))
    obterStatusLimpezaGold.mockResolvedValue({ fase: null, linhasPorTabela: {}, totalLinhasRemovidas: 0 })
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
  })

  it('lista os municípios e soma os totais incluídos', async () => {
    wrapper = montar()
    await flushPromises()

    expect(wrapper.text()).toContain('Curitiba')
    expect(wrapper.text()).toContain('Maringá')
    expect(wrapper.text()).toContain('2')
    expect(wrapper.text()).toContain('de 3 municípios incluídos')
  })

  it('o botão "Limpar a Gold" fica antes da lista de municípios, não no final da página', async () => {
    wrapper = montar()
    await flushPromises()

    const secoes = wrapper.findAll('.card-secao')
    expect(secoes[0].classes()).toContain('card-secao--perigo')
    expect(secoes[0].text()).toContain('Limpar a Gold')
    expect(secoes[1].text()).toContain('municípios incluídos')
  })

  it('passa os municípios pro mapa e alterna a inclusão quando o mapa emite "alternar" (clique no polígono)', async () => {
    wrapper = montar()
    await flushPromises()

    const mapa = wrapper.findComponent({ name: 'SeletorMapaMunicipios' })
    expect(mapa.exists()).toBe(true)
    expect(mapa.props('municipios')).toHaveLength(3)
    expect(mapa.props('municipios').find((m) => m.codIbge === 4100103).incluirPublicacao).toBe(false)

    await mapa.vm.$emit('alternar', 4100103)
    await flushPromises()

    expect(wrapper.text()).toContain('3 de 3 municípios incluídos')
  })

  it('o seletor de foco lista os municípios filtrados pela busca', async () => {
    wrapper = montar()
    await flushPromises()

    const select = wrapper.find('select')
    expect(select.text()).toContain('Curitiba')
    expect(select.text()).toContain('Maringá')
    expect(select.text()).toContain('Abatiá')

    await wrapper.find('input[type="search"]').setValue('cur')
    await flushPromises()

    expect(select.text()).toContain('Curitiba')
    expect(select.text()).not.toContain('Maringá')
  })

  it('marcar todos e desmarcar todos alteram a seleção de todas as linhas', async () => {
    wrapper = montar()
    await flushPromises()

    await wrapper.findAll('button').find((b) => b.text() === 'Desmarcar todos').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('0 de 3 municípios incluídos')

    await wrapper.findAll('button').find((b) => b.text() === 'Marcar todos').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('3 de 3 municípios incluídos')
  })

  it('salva a seleção e mostra mensagem de sucesso', async () => {
    salvarSelecaoMunicipios.mockResolvedValue(null)
    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-primario').trigger('click')
    await flushPromises()

    expect(salvarSelecaoMunicipios).toHaveBeenCalled()
    expect(wrapper.text()).toContain('Seleção salva')
  })

  it('mostra erro se salvar a seleção falhar', async () => {
    salvarSelecaoMunicipios.mockRejectedValue(new Error('Falha ao salvar'))
    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-primario').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Falha ao salvar')
  })

  it('abre a confirmação de limpeza e cancela sem chamar o backend', async () => {
    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-perigo').trigger('click')
    expect(wrapper.text()).toContain('Limpar a Gold por completo?')

    await wrapper.findAll('button').find((b) => b.text() === 'Cancelar').trigger('click')
    expect(wrapper.text()).not.toContain('Limpar a Gold por completo?')
    expect(limparGold).not.toHaveBeenCalled()
  })

  it('confirma a limpeza, acompanha o progresso por polling e mostra o detalhamento por tabela ao concluir', async () => {
    vi.useFakeTimers()
    limparGold.mockResolvedValue({
      fase: 'INICIANDO',
      tabelaAtual: null,
      tabelasProcessadas: 0,
      totalTabelas: 11,
      percentual: 0,
      linhasPorTabela: {},
      totalLinhasRemovidas: 0,
    })
    obterStatusLimpezaGold
      .mockResolvedValueOnce({ fase: null, linhasPorTabela: {}, totalLinhasRemovidas: 0 }) // checagem no mount
      .mockResolvedValueOnce({
        fase: 'APAGANDO',
        tabelaAtual: 'gold.sobreposicao_publicada',
        tabelasProcessadas: 1,
        totalTabelas: 11,
        percentual: 9,
        linhasPorTabela: { 'gold.sobreposicao_publicada': 10 },
        totalLinhasRemovidas: 10,
      })
      .mockResolvedValueOnce({
        fase: 'CONCLUIDO',
        tabelaAtual: null,
        tabelasProcessadas: 11,
        totalTabelas: 11,
        percentual: 100,
        linhasPorTabela: { 'gold.sobreposicao_publicada': 10, 'gold.imovel_publicado': 32 },
        totalLinhasRemovidas: 42,
      })

    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-perigo').trigger('click')
    await wrapper.find('.modal-footer .btn-perigo').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Limpando a Gold')

    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()
    expect(wrapper.text()).toContain('gold.sobreposicao_publicada'.replace('gold.', '').split('_').map((p) => p[0].toUpperCase() + p.slice(1)).join(' '))
    expect(wrapper.text()).toContain('1 de 11 tabelas')

    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(wrapper.text()).toContain('Gold limpa')
    expect(wrapper.text()).toContain('42')
    expect(wrapper.text()).toContain('Imovel Publicado')
  })

  it('exibe a fase de erro quando disparar a limpeza falha de cara', async () => {
    limparGold.mockRejectedValue(new Error('Já existe uma publicação da Gold em andamento.'))
    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-perigo').trigger('click')
    await wrapper.find('.modal-footer .btn-perigo').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Falha ao limpar a Gold')
    expect(wrapper.text()).toContain('Já existe uma publicação da Gold em andamento.')
  })

  it('exibe a fase de erro quando o polling reporta falha no meio da limpeza', async () => {
    vi.useFakeTimers()
    limparGold.mockResolvedValue({ fase: 'INICIANDO', tabelasProcessadas: 0, totalTabelas: 11, linhasPorTabela: {} })
    obterStatusLimpezaGold
      .mockResolvedValueOnce({ fase: null, linhasPorTabela: {}, totalLinhasRemovidas: 0 })
      .mockResolvedValueOnce({
        fase: 'ERRO',
        tabelasProcessadas: 2,
        totalTabelas: 11,
        linhasPorTabela: { 'gold.sobreposicao_publicada': 10 },
        mensagemErro: 'Oracle fora do ar',
      })

    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-perigo').trigger('click')
    await wrapper.find('.modal-footer .btn-perigo').trigger('click')
    await flushPromises()

    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(wrapper.text()).toContain('Falha ao limpar a Gold')
    expect(wrapper.text()).toContain('Oracle fora do ar')
  })

  it('ao montar com uma limpeza já em andamento (ex.: página recarregada no meio), reabre o modal em modo PROCESSANDO', async () => {
    obterStatusLimpezaGold.mockResolvedValue({
      fase: 'APAGANDO',
      tabelaAtual: 'gold.imovel_publicado',
      tabelasProcessadas: 4,
      totalTabelas: 11,
      percentual: 36,
      linhasPorTabela: { 'gold.imovel_publicado': 32 },
      totalLinhasRemovidas: 32,
    })

    wrapper = montar()
    await flushPromises()

    expect(wrapper.text()).toContain('Limpando a Gold')
    expect(wrapper.text()).toContain('4 de 11 tabelas')
    expect(limparGold).not.toHaveBeenCalled()
  })

  it('clicar fora do modal durante o processamento não fecha a janela', async () => {
    vi.useFakeTimers()
    limparGold.mockResolvedValue({ fase: 'INICIANDO', tabelasProcessadas: 0, totalTabelas: 11, linhasPorTabela: {} })
    obterStatusLimpezaGold.mockResolvedValue({ fase: 'APAGANDO', tabelasProcessadas: 1, totalTabelas: 11, linhasPorTabela: {} })

    wrapper = montar()
    await flushPromises()

    await wrapper.find('.btn-perigo').trigger('click')
    await wrapper.find('.modal-footer .btn-perigo').trigger('click')
    await flushPromises()

    await wrapper.find('.modal-backdrop').trigger('click')
    expect(wrapper.text()).toContain('Limpando a Gold')
  })
})
