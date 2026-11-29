<script setup>
/**
 * Configuração de Publicação (LIZARDS-64): reduz o recorte de municípios publicado na
 * Gold, sem reingerir nada (Bronze e Silver continuam com o Paraná inteiro guardado).
 * Só o perfil Administrador (permissão publicacao:configurar) abre esta tela.
 *
 * Fluxo: marcar/desmarcar municípios → Salvar seleção → Limpar a Gold (apaga só os dados
 * publicados, nunca os catálogos) → ir em Lotes e Pipeline e clicar "Migrar para Gold" de
 * novo, que já respeita a seleção salva acima.
 */
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import {
  limparGold,
  listarMunicipiosPublicacao,
  obterStatusLimpezaGold,
  salvarSelecaoMunicipios,
} from '../services/publicacaoService'

const municipios = ref([])
const busca = ref('')
const carregando = ref(true)
const erro = ref('')
const salvando = ref(false)
const sucesso = ref('')
let temporizadorSucesso = null

const confirmandoLimpeza = ref(false)
// 'CONFIRMACAO' | 'PROCESSANDO' | 'SUCESSO' | 'ERRO' - mesmo padrão de LotesView.vue (faseGold).
const faseLimpeza = ref('CONFIRMACAO')
const progressoLimpeza = ref(null)
const erroLimpeza = ref('')
const botaoCancelarLimpeza = ref(null)
let timerPollingLimpeza = null

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    municipios.value = await listarMunicipiosPublicacao()
  } catch (e) {
    erro.value = e.message
  } finally {
    carregando.value = false
  }
}

/**
 * Recupera o acompanhamento se a limpeza já estava rodando (ex.: a pessoa atualizou a
 * página no meio) - mesmo princípio de verificarStatusGoldAtivo() em LotesView.vue.
 */
async function verificarLimpezaEmAndamento() {
  try {
    const status = await obterStatusLimpezaGold()
    if (status?.fase === 'INICIANDO' || status?.fase === 'APAGANDO') {
      progressoLimpeza.value = status
      faseLimpeza.value = 'PROCESSANDO'
      confirmandoLimpeza.value = true
      iniciarPollingLimpeza()
    }
  } catch (e) {
    // ignora - a tela funciona normalmente sem essa checagem de recuperação
  }
}

onMounted(async () => {
  await carregar()
  await verificarLimpezaEmAndamento()
})

onUnmounted(() => {
  clearTimeout(temporizadorSucesso)
  pararPollingLimpeza()
})

const municipiosFiltrados = computed(() => {
  const termo = busca.value.trim().toLowerCase()
  if (!termo) return municipios.value
  return municipios.value.filter((m) => m.nome.toLowerCase().includes(termo))
})

const totalIncluidos = computed(() => municipios.value.filter((m) => m.incluirPublicacao).length)
const imoveisIncluidos = computed(() =>
  municipios.value.filter((m) => m.incluirPublicacao).reduce((soma, m) => soma + m.qtdImoveis, 0),
)

function marcarTodos(valor) {
  municipios.value.forEach((m) => (m.incluirPublicacao = valor))
}

function mostrarSucesso(texto) {
  sucesso.value = texto
  clearTimeout(temporizadorSucesso)
  temporizadorSucesso = setTimeout(() => (sucesso.value = ''), 4000)
}

async function salvar() {
  salvando.value = true
  erro.value = ''
  try {
    await salvarSelecaoMunicipios(
      municipios.value.map((m) => ({ codIbge: m.codIbge, incluirPublicacao: m.incluirPublicacao })),
    )
    mostrarSucesso(
      `Seleção salva: ${totalIncluidos.value} de ${municipios.value.length} municípios incluídos na próxima publicação.`,
    )
  } catch (e) {
    erro.value = e.message
  } finally {
    salvando.value = false
  }
}

async function abrirConfirmacaoLimpeza() {
  progressoLimpeza.value = null
  erroLimpeza.value = ''
  faseLimpeza.value = 'CONFIRMACAO'
  confirmandoLimpeza.value = true
  await nextTick()
  botaoCancelarLimpeza.value?.focus()
}

function fecharConfirmacaoLimpeza() {
  if (faseLimpeza.value === 'PROCESSANDO') return
  pararPollingLimpeza()
  confirmandoLimpeza.value = false
}

async function confirmarLimpeza() {
  faseLimpeza.value = 'PROCESSANDO'
  erroLimpeza.value = ''
  try {
    progressoLimpeza.value = await limparGold()
    iniciarPollingLimpeza()
  } catch (e) {
    faseLimpeza.value = 'ERRO'
    erroLimpeza.value = e.message
  }
}

function iniciarPollingLimpeza() {
  pararPollingLimpeza()
  timerPollingLimpeza = setInterval(async () => {
    try {
      const status = await obterStatusLimpezaGold()
      progressoLimpeza.value = status
      if (status?.fase === 'CONCLUIDO') {
        pararPollingLimpeza()
        faseLimpeza.value = 'SUCESSO'
      } else if (status?.fase === 'ERRO') {
        pararPollingLimpeza()
        faseLimpeza.value = 'ERRO'
        erroLimpeza.value = status.mensagemErro || 'Falha ao limpar a Gold.'
      }
    } catch (e) {
      // ignora falha intermitente de polling - tenta de novo no próximo tick
    }
  }, 1000)
}

function pararPollingLimpeza() {
  if (timerPollingLimpeza) {
    clearInterval(timerPollingLimpeza)
    timerPollingLimpeza = null
  }
}

function formatarTabela(nome) {
  return nome
    .replace(/^gold\./, '')
    .split('_')
    .map((palavra) => palavra.charAt(0).toUpperCase() + palavra.slice(1))
    .join(' ')
}
</script>

<template>
  <div class="pagina-acesso">
    <header>
      <p class="etiqueta">ADMINISTRAÇÃO</p>
      <h1 class="titulo">Configuração de Publicação</h1>
      <p class="subtitulo">
        Escolha quais municípios entram na próxima publicação da Gold. Reduz o volume da
        demonstração online sem reingerir nada — a Bronze e a Silver continuam com o
        Paraná inteiro guardado.
      </p>
    </header>

    <p v-if="erro" class="alerta-erro">{{ erro }}</p>
    <p v-if="sucesso" class="alerta--sucesso">{{ sucesso }}</p>

    <section class="card-secao card-secao--perigo">
      <h2 class="titulo-secao-perigo">Limpar a Gold</h2>
      <p class="texto-fraco">
        Apaga todos os indicadores, camadas de mapa e detalhes de imóvel já publicados
        (nunca os catálogos de indicador ou de camada). Os lotes voltam de "Promovido na
        Gold" para "Promovido na Silver". Depois de limpar, vá em
        <router-link to="/lotes">Lotes e Pipeline</router-link> e clique em
        "Migrar para Gold" — a publicação nova já respeita a seleção salva abaixo.
      </p>
      <button type="button" class="btn-perigo" @click="abrirConfirmacaoLimpeza">Limpar a Gold</button>
    </section>

    <section class="card-secao">
      <div class="resumo-selecao">
        <strong>{{ totalIncluidos }}</strong> de {{ municipios.length }} municípios incluídos
        <span class="texto-fraco">· {{ imoveisIncluidos.toLocaleString('pt-BR') }} imóveis na próxima publicação</span>
      </div>

      <div class="barra-acoes">
        <input
          v-model="busca"
          type="search"
          class="campo-texto"
          placeholder="Procurar município…"
          aria-label="Procurar município"
        />
        <button type="button" class="btn-secundario" @click="marcarTodos(true)">Marcar todos</button>
        <button type="button" class="btn-secundario" @click="marcarTodos(false)">Desmarcar todos</button>
        <button type="button" class="btn-primario" :disabled="salvando || carregando" @click="salvar">
          {{ salvando ? 'Salvando…' : 'Salvar seleção' }}
        </button>
      </div>

      <p v-if="carregando" class="estado-vazio">Carregando municípios…</p>
      <p v-else-if="municipiosFiltrados.length === 0" class="estado-vazio">Nenhum município encontrado.</p>
      <div v-else class="tabela-container">
        <table class="tabela-dados">
          <thead>
            <tr>
              <th scope="col" class="col-check"></th>
              <th scope="col">Município</th>
              <th scope="col" class="col-numero">Imóveis na Silver</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in municipiosFiltrados" :key="m.codIbge">
              <td class="col-check">
                <input
                  :id="`municipio-${m.codIbge}`"
                  v-model="m.incluirPublicacao"
                  type="checkbox"
                  :aria-label="`Incluir ${m.nome} na publicação`"
                />
              </td>
              <td>
                <label :for="`municipio-${m.codIbge}`">{{ m.nome }}</label>
              </td>
              <td class="col-numero">{{ m.qtdImoveis.toLocaleString('pt-BR') }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div v-if="confirmandoLimpeza" class="modal-backdrop" @click.self="fecharConfirmacaoLimpeza">
      <div
        class="modal-dialog modal-confirmacao"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-confirmacao-limpeza"
        aria-describedby="texto-confirmacao-limpeza"
      >
        <template v-if="faseLimpeza === 'CONFIRMACAO'">
          <div class="confirmacao-corpo">
            <span class="confirmacao-icone confirmacao-icone--perigo" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 3v8M6.3 6.3a8 8 0 1 0 11.4 0" /></svg>
            </span>
            <div>
              <h2 id="titulo-confirmacao-limpeza" class="confirmacao-titulo">Limpar a Gold por completo?</h2>
              <ul id="texto-confirmacao-limpeza" class="confirmacao-efeitos">
                <li>Apaga todos os indicadores, camadas de mapa e detalhes de imóvel já publicados.</li>
                <li>Os catálogos (tipos de indicador, camadas de mapa) continuam intactos.</li>
                <li>Os lotes voltam para "Promovido na Silver" — precisam ser republicados.</li>
                <li>Não afeta a Bronze nem a Silver: nenhum dado ingerido se perde.</li>
              </ul>
            </div>
          </div>
          <footer class="modal-footer">
            <button
              ref="botaoCancelarLimpeza"
              type="button"
              class="btn-secundario"
              @click="fecharConfirmacaoLimpeza"
            >
              Cancelar
            </button>
            <button type="button" class="btn-perigo" @click="confirmarLimpeza">Limpar a Gold</button>
          </footer>
        </template>

        <template v-else-if="faseLimpeza === 'PROCESSANDO'">
          <div class="confirmacao-corpo">
            <span class="confirmacao-icone confirmacao-icone--perigo" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 3v8M6.3 6.3a8 8 0 1 0 11.4 0" /></svg>
            </span>
            <div class="confirmacao-progresso">
              <h2 class="confirmacao-titulo">Limpando a Gold…</h2>
              <p class="confirmacao-usuario">
                <span v-if="progressoLimpeza?.tabelaAtual">
                  Apagando <strong>{{ formatarTabela(progressoLimpeza.tabelaAtual) }}</strong>…
                </span>
                <span v-else>Iniciando…</span>
                ({{ progressoLimpeza?.tabelasProcessadas ?? 0 }} de {{ progressoLimpeza?.totalTabelas ?? 0 }} tabelas)
              </p>
              <div class="progresso-wrapper">
                <div class="barra-trilho">
                  <div
                    class="barra-preenchimento"
                    :style="{ width: (progressoLimpeza?.percentual ?? 0) + '%' }"
                  ></div>
                </div>
              </div>
              <ul v-if="Object.keys(progressoLimpeza?.linhasPorTabela ?? {}).length" class="confirmacao-detalhe-tabelas">
                <li v-for="(linhas, tabela) in progressoLimpeza.linhasPorTabela" :key="tabela">
                  <span>{{ formatarTabela(tabela) }}</span>
                  <strong>{{ linhas.toLocaleString('pt-BR') }}</strong>
                </li>
              </ul>
            </div>
          </div>
        </template>

        <template v-else-if="faseLimpeza === 'ERRO'">
          <div class="confirmacao-corpo">
            <span class="confirmacao-icone confirmacao-icone--perigo" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 8v5M12 16h.01M12 3 2 20h20L12 3Z" /></svg>
            </span>
            <div>
              <h2 class="confirmacao-titulo">Falha ao limpar a Gold</h2>
              <p class="confirmacao-usuario">{{ erroLimpeza }}</p>
            </div>
          </div>
          <footer class="modal-footer">
            <button type="button" class="btn-secundario" @click="confirmandoLimpeza = false">Fechar</button>
          </footer>
        </template>

        <template v-else>
          <div class="confirmacao-corpo">
            <span class="confirmacao-icone confirmacao-icone--sucesso" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="m5 13 4 4L19 7" /></svg>
            </span>
            <div>
              <h2 class="confirmacao-titulo">Gold limpa</h2>
              <p class="confirmacao-usuario">
                {{ (progressoLimpeza?.totalLinhasRemovidas ?? 0).toLocaleString('pt-BR') }} linhas removidas.
              </p>
              <ul class="confirmacao-detalhe-tabelas">
                <li v-for="(linhas, tabela) in progressoLimpeza?.linhasPorTabela" :key="tabela">
                  <span>{{ formatarTabela(tabela) }}</span>
                  <strong>{{ linhas.toLocaleString('pt-BR') }}</strong>
                </li>
              </ul>
              <p class="texto-fraco">
                Vá em <router-link to="/lotes">Lotes e Pipeline</router-link> e clique em "Migrar para Gold".
              </p>
            </div>
          </div>
          <footer class="modal-footer">
            <button type="button" class="btn-primario" @click="confirmandoLimpeza = false">Entendi</button>
          </footer>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped src="../styles/views/ConfiguracaoPublicacaoView.css"></style>
