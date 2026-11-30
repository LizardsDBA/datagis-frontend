<script setup>
/**
 * Seleção visual de municípios no mapa do Paraná (LIZARDS-64), usada em
 * ConfiguracaoPublicacaoView.vue no lugar da antiga tabela com checkbox por linha.
 *
 * Mesma informação e mesma ação de antes, só que em cima do mapa: passar o mouse mostra
 * nome + quantidade de imóveis na Silver + se está incluído; clicar alterna a inclusão.
 * O pai continua dono do array `municipios` (mesmo objeto, mutado em cada toggle) - este
 * componente só lê e emite `alternar`, igual ao antigo `v-model` do checkbox da tabela.
 *
 * Desenho reaproveitado de ConjuntosView.vue (contorno do Paraná via Gold, máscara fora
 * do estado, tiles do OpenStreetMap) - mas aqui os municípios são uma camada vetorial, e
 * vêm da **Silver**, não da Gold (achado ao vivo, 2026-11-29): a Gold só tem a camada
 * MUNICIPIO depois de uma publicação, e esta tela existe justamente pra configurar o
 * recorte ANTES de publicar (ou logo após "Limpar a Gold") - usar a Gold aqui criava uma
 * trava circular (nunca dava pra configurar antes da primeira vez). O contorno do Paraná
 * (só decoração - máscara e trava de zoom) continua vindo da Gold e é opcional: se ainda
 * não foi publicado, o mapa funciona normalmente, só sem a moldura.
 */
import { onMounted, onUnmounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { buscarContornoParana } from '../services/geoserverService'
import { buscarGeometriaMunicipiosPublicacao } from '../services/publicacaoService'
import { estadoTema } from '../tema'

const props = defineProps({
  municipios: { type: Array, required: true },
  /** codIbge pra focar/enquadrar no mapa (ex.: escolhido no seletor de busca do pai). */
  foco: { type: [String, Number, null], default: null },
})

const emit = defineEmits(['alternar'])

const mapaEl = ref(null)
const carregando = ref(true)
const erro = ref('')
const avisoContorno = ref('')

let mapa = null
let camadaMunicipios = null
let contornoParana = null
let mascara = null
let limitesParana = null
let geoMunicipios = null
const layersPorCodigo = new Map()

function escaparHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

function municipioPorCodigo(cod) {
  return props.municipios.find((m) => String(m.codIbge) === String(cod))
}

function estiloDoMunicipio(cod) {
  const m = municipioPorCodigo(cod)
  const incluido = m ? m.incluirPublicacao : true
  return incluido
    ? { weight: 1, color: '#15803d', fillColor: '#22c55e', fillOpacity: 0.45 }
    : { weight: 1, color: '#64748b', fillColor: '#cbd5e1', fillOpacity: 0.2 }
}

function tooltipDoMunicipio(cod) {
  const m = municipioPorCodigo(cod)
  if (!m) return 'Carregando…'
  return `
    <div class="info-mapa">
      <strong class="info-titulo">${escaparHtml(m.nome)}</strong>
      <span class="info-linha">${m.qtdImoveis.toLocaleString('pt-BR')} imóve${m.qtdImoveis === 1 ? 'l' : 'is'} na Silver</span>
      <span class="info-alerta ${m.incluirPublicacao ? 'info-alerta--sucesso' : 'info-alerta--erro'}">
        ${m.incluirPublicacao ? 'Incluído na publicação' : 'Excluído da publicação'}
      </span>
    </div>
  `
}

/** Repinta todos os polígonos a partir do estado atual de `municipios` - cobre tanto o
 *  clique direto no mapa quanto "Marcar todos"/"Desmarcar todos" feitos na tela pai. */
function restilizarTudo() {
  layersPorCodigo.forEach((layer, cod) => layer.setStyle(estiloDoMunicipio(cod)))
}

watch(() => props.municipios, () => {
  tentarDesenharMunicipios()
  restilizarTudo()
}, { deep: true })

watch(() => props.foco, (cod) => {
  if (cod == null) return
  const layer = layersPorCodigo.get(String(cod))
  if (!layer || !mapa) return
  mapa.fitBounds(layer.getBounds(), { padding: [40, 40], maxZoom: 12 })
  layer.setStyle({ weight: 4 })
  layer.openTooltip()
  setTimeout(() => layer.setStyle(estiloDoMunicipio(cod)), 1200)
})

function corDoTema(variavel, padrao) {
  const cor = getComputedStyle(document.documentElement).getPropertyValue(variavel).trim()
  return cor || padrao
}

function aplicarCoresDoTema() {
  mascara?.setStyle({ fillColor: corDoTema('--cor-branco', '#ffffff') })
  contornoParana?.setStyle({ color: corDoTema('--cor-slate-900', '#0f172a') })
}

function aneisExternos(geojson) {
  const aneis = []
  geojson.features.forEach((f) => {
    const g = f.geometry
    const poligonos = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
    poligonos.forEach((p) => aneis.push(p[0].map(([lng, lat]) => [lat, lng])))
  })
  return aneis
}

function prenderNoParana() {
  if (!limitesParana) return
  mapa.setMaxBounds(null)
  mapa.setMinZoom(0)
  mapa.fitBounds(limitesParana, { animate: false })
  mapa.setMinZoom(mapa.getZoom())
  mapa.options.maxBoundsViscosity = 1.0
  mapa.setMaxBounds(mapa.getBounds())
}

async function desenharContornoParana() {
  const contorno = await buscarContornoParana()
  if (!contorno.features?.length) throw new Error('a camada LIMITE_PR ainda não foi publicada na Gold')
  mapa.createPane('mascara')
  mapa.getPane('mascara').style.zIndex = 350
  mapa.getPane('mascara').style.pointerEvents = 'none'
  const mundo = [[-90, -360], [-90, 360], [90, 360], [90, -360]]
  mascara = L.polygon([mundo, ...aneisExternos(contorno)], {
    pane: 'mascara',
    stroke: false,
    fillColor: corDoTema('--cor-branco', '#ffffff'),
    fillOpacity: 0.6,
    interactive: false,
  }).addTo(mapa)
  contornoParana = L.geoJSON(contorno, {
    pane: 'mascara',
    style: { color: corDoTema('--cor-slate-900', '#0f172a'), weight: 2, fill: false },
    interactive: false,
  }).addTo(mapa)
  limitesParana = contornoParana.getBounds()
  prenderNoParana()
}

function tentarDesenharMunicipios() {
  if (camadaMunicipios || !geoMunicipios || props.municipios.length === 0) return
  camadaMunicipios = L.geoJSON(geoMunicipios, {
    style: (feature) => estiloDoMunicipio(feature.properties.COD_NATURAL),
    onEachFeature: (feature, layer) => {
      const cod = String(feature.properties.COD_NATURAL)
      layersPorCodigo.set(cod, layer)
      layer.bindTooltip('', { sticky: true, direction: 'top', className: 'info-mapa--curta' })
      layer.on('mouseover', () => {
        layer.setStyle({ weight: 3 })
        layer.setTooltipContent(tooltipDoMunicipio(cod))
        layer.bringToFront()
      })
      layer.on('mouseout', () => layer.setStyle(estiloDoMunicipio(cod)))
      layer.on('click', () => {
        emit('alternar', cod)
        layer.setStyle(estiloDoMunicipio(cod))
        layer.setTooltipContent(tooltipDoMunicipio(cod))
      })
    },
  }).addTo(mapa)
  // Sem contorno (Gold ainda não publicada), ninguém mais chama fitBounds - sem isso o
  // Leaflet nunca sabe pra onde olhar e o mapa fica em branco, mesmo com os polígonos
  // desenhados (achado ao vivo, 2026-11-29). Com contorno, prenderNoParana() já fez isso
  // e com mais precisão (inclui a máscara) - não repete.
  if (!limitesParana) {
    mapa.fitBounds(camadaMunicipios.getBounds())
  }
}

async function carregarMunicipiosGeo() {
  geoMunicipios = await buscarGeometriaMunicipiosPublicacao()
  if (!geoMunicipios.features?.length) throw new Error('nenhum município com geometria na Silver')
  tentarDesenharMunicipios()
}

function iniciarMapa() {
  mapa = L.map(mapaEl.value, { zoomSnap: 0.25, zoomDelta: 0.5, preferCanvas: true })
  mapa.createPane('fundo')
  mapa.getPane('fundo').style.zIndex = 150
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    pane: 'fundo',
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap',
  }).addTo(mapa)
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(mapa)
}

onMounted(async () => {
  iniciarMapa()
  // Município (Silver) é o caminho crítico - sempre deveria funcionar, mesmo sem nenhuma
  // publicação ainda. Contorno (Gold, só decoração) é independente: se falhar, o mapa
  // continua usável, só sem a moldura/máscara do estado.
  try {
    await carregarMunicipiosGeo()
  } catch (e) {
    erro.value = `Não foi possível carregar os municípios (${e.message}).`
  } finally {
    carregando.value = false
  }
  try {
    await desenharContornoParana()
  } catch (e) {
    avisoContorno.value = `Contorno do Paraná indisponível (${e.message}) - o mapa funciona normalmente sem ele.`
  }
})

onUnmounted(() => {
  mapa?.remove()
  mapa = null
})

watch(() => estadoTema.atual, aplicarCoresDoTema)
</script>

<template>
  <div class="mapa-municipios-wrapper">
    <p v-if="erro" class="alerta-erro">{{ erro }}</p>
    <p v-else-if="avisoContorno" class="aviso-contorno">{{ avisoContorno }}</p>
    <div ref="mapaEl" class="mapa-municipios"></div>
    <p v-if="carregando" class="estado-vazio">Carregando mapa…</p>
    <div class="legenda-mapa">
      <span class="amostra-legenda" style="--cor: #22c55e"></span> Incluído na publicação
      <span class="amostra-legenda" style="--cor: #cbd5e1"></span> Excluído da publicação
      <span class="texto-fraco">· passe o mouse para ver detalhes, clique para incluir/excluir</span>
    </div>
  </div>
</template>

<style scoped src="../styles/components/SeletorMapaMunicipios.css"></style>
