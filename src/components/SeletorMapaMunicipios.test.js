import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import SeletorMapaMunicipios from './SeletorMapaMunicipios.vue'
import { buscarContornoParana } from '../services/geoserverService'
import { buscarGeometriaMunicipiosPublicacao } from '../services/publicacaoService'

vi.mock('../services/geoserverService', () => ({
  buscarContornoParana: vi.fn(),
}))

vi.mock('../services/publicacaoService', () => ({
  buscarGeometriaMunicipiosPublicacao: vi.fn(),
}))

// Leaflet isolado: nada de tile real nem layout de navegador. Diferente do mock mais
// simples de ConjuntosView.test.js, aqui o geoJSON precisa de verdade invocar
// onEachFeature por feição (é dele que vem o hover/clique por polígono).
function criarCamadaFalsa() {
  const eventos = {}
  return {
    setStyle: vi.fn(),
    bindTooltip: vi.fn(),
    setTooltipContent: vi.fn(),
    openTooltip: vi.fn(),
    bringToFront: vi.fn(),
    getBounds: () => ({ fake: true }),
    on(evento, fn) {
      eventos[evento] = fn
      return this
    },
    _disparar(evento, ...args) {
      eventos[evento]?.(...args)
    },
    addTo(m) {
      m?._camadas?.add(this)
      return this
    },
  }
}

const { mapaFalso } = vi.hoisted(() => ({ mapaFalso: {} }))
let ultimasCamadasMunicipio = []

vi.mock('leaflet', () => ({
  default: {
    map: vi.fn(() => Object.assign(mapaFalso, {
      _camadas: new Set(),
      _paineis: {},
      options: {},
      setMaxBounds: vi.fn(),
      fitBounds: vi.fn(),
      setMinZoom: vi.fn(),
      getZoom: () => 7,
      getBounds: () => ({ fake: true }),
      createPane: vi.fn((nome) => (mapaFalso._paineis[nome] = { style: {} })),
      getPane: (nome) => mapaFalso._paineis[nome] ?? { style: {} },
      remove: vi.fn(),
    })),
    control: { scale: vi.fn(() => ({ addTo: vi.fn() })) },
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    polygon: vi.fn(() => ({ addTo: vi.fn(), setStyle: vi.fn() })),
    geoJSON: vi.fn((geo, options) => {
      const camadas = (geo.features ?? []).map((feature) => {
        const layer = criarCamadaFalsa()
        options?.onEachFeature?.(feature, layer)
        return layer
      })
      if (options?.onEachFeature) ultimasCamadasMunicipio = camadas
      return {
        addTo: vi.fn(function () { return this }),
        getBounds: () => ({ fake: true }),
        setStyle: vi.fn(),
      }
    }),
  },
}))

const CONTORNO = {
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-50, -25], [-49, -25], [-49, -24], [-50, -25]]] } }],
}

function featureMunicipio(codNatural) {
  return {
    type: 'Feature',
    properties: { COD_NATURAL: codNatural, ROTULO: 'x' },
    geometry: { type: 'Polygon', coordinates: [[[-50, -25], [-49, -25], [-49, -24], [-50, -25]]] },
  }
}

const GEO_MUNICIPIOS = {
  type: 'FeatureCollection',
  features: [featureMunicipio('4106902'), featureMunicipio('4115200')],
}

const MUNICIPIOS = [
  { codIbge: 4106902, nome: 'Curitiba', qtdImoveis: 112, incluirPublicacao: true },
  { codIbge: 4115200, nome: 'Maringá', qtdImoveis: 1848, incluirPublicacao: false },
]

describe('SeletorMapaMunicipios.vue', () => {
  let wrapper

  beforeEach(() => {
    vi.clearAllMocks()
    ultimasCamadasMunicipio = []
    buscarContornoParana.mockResolvedValue(CONTORNO)
    buscarGeometriaMunicipiosPublicacao.mockResolvedValue(GEO_MUNICIPIOS)
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('desenha um polígono por município (vindo da Silver) e não mostra erro nem aviso quando tudo carrega', async () => {
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS } })
    await flushPromises()

    expect(buscarContornoParana).toHaveBeenCalled()
    expect(buscarGeometriaMunicipiosPublicacao).toHaveBeenCalled()
    expect(ultimasCamadasMunicipio).toHaveLength(2)
    expect(wrapper.find('.alerta-erro').exists()).toBe(false)
    expect(wrapper.find('.aviso-contorno').exists()).toBe(false)
  })

  it('mostra erro (bloqueante) quando os municípios da Silver falham ao carregar', async () => {
    buscarGeometriaMunicipiosPublicacao.mockRejectedValue(new Error('falha de rede'))
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS } })
    await flushPromises()

    expect(wrapper.text()).toContain('Não foi possível carregar os municípios')
  })

  it('a tela ainda funciona (municípios no mapa) mesmo sem a Gold já ter publicado o contorno do Paraná - achado ao vivo, 2026-11-29', async () => {
    buscarContornoParana.mockRejectedValue(new Error('a camada LIMITE_PR ainda não foi publicada na Gold'))
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS } })
    await flushPromises()

    expect(wrapper.find('.alerta-erro').exists()).toBe(false)
    expect(wrapper.text()).toContain('Contorno do Paraná indisponível')
    expect(ultimasCamadasMunicipio).toHaveLength(2)
    // Sem contorno, ninguém mais enquadra o mapa - sem isso o Leaflet não sabe pra onde
    // olhar e a tela fica em branco mesmo com os polígonos desenhados (achado ao vivo).
    expect(mapaFalso.fitBounds).toHaveBeenCalledWith({ fake: true })
  })

  it('passar o mouse no polígono mostra nome, quantidade de imóveis e se está incluído', async () => {
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS } })
    await flushPromises()

    const camadaCuritiba = ultimasCamadasMunicipio[0]
    camadaCuritiba._disparar('mouseover')

    expect(camadaCuritiba.setTooltipContent).toHaveBeenCalledWith(expect.stringContaining('Curitiba'))
    expect(camadaCuritiba.setTooltipContent).toHaveBeenCalledWith(expect.stringContaining('112'))
    expect(camadaCuritiba.setTooltipContent).toHaveBeenCalledWith(expect.stringContaining('Incluído na publicação'))

    const camadaMaringa = ultimasCamadasMunicipio[1]
    camadaMaringa._disparar('mouseover')
    expect(camadaMaringa.setTooltipContent).toHaveBeenCalledWith(expect.stringContaining('Excluído da publicação'))
  })

  it('clicar no polígono emite "alternar" com o código do município', async () => {
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS } })
    await flushPromises()

    ultimasCamadasMunicipio[0]._disparar('click')

    expect(wrapper.emitted('alternar')).toEqual([['4106902']])
  })

  it('quando a lista de municípios muda (ex.: Marcar todos no pai), repinta todos os polígonos', async () => {
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS } })
    await flushPromises()

    const camadaMaringa = ultimasCamadasMunicipio[1]
    camadaMaringa.setStyle.mockClear()

    const municipiosAtualizados = MUNICIPIOS.map((m) => ({ ...m, incluirPublicacao: true }))
    await wrapper.setProps({ municipios: municipiosAtualizados })
    await flushPromises()

    expect(camadaMaringa.setStyle).toHaveBeenCalled()
  })

  it('focar um município (prop foco) enquadra o mapa nele', async () => {
    wrapper = mount(SeletorMapaMunicipios, { props: { municipios: MUNICIPIOS, foco: null } })
    await flushPromises()

    const camadaMaringa = ultimasCamadasMunicipio[1]
    await wrapper.setProps({ foco: 4115200 })

    expect(camadaMaringa.openTooltip).toHaveBeenCalled()
  })
})
