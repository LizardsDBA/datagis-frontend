<script setup>
/**
 * Documentação da API externa (/api/externo/v1), dentro do próprio sistema - achado ao
 * vivo (2026-12-02): testando pelo Insomnia, foi preciso descobrir os parâmetros na marca
 * (código-fonte/tentativa e erro), já que a API não tem Swagger/OpenAPI exposto. Em vez de
 * anotar o controller (springdoc já está no projeto, mas geraria uma doc genérica, sem a
 * explicação de cada indicador), esta tela documenta à mão os 3 endpoints hoje existentes -
 * conteúdo estático porque a API é pequena e estável; se crescer, vale then gerar via
 * OpenAPI.
 *
 * Content-only: nenhuma chamada à API daqui, só documentação de leitura.
 */
import { ref } from 'vue'

const BASE_URL = 'https://datagis.com.br'

const copiado = ref('')
async function copiar(texto, chave) {
  try {
    await navigator.clipboard.writeText(texto)
    copiado.value = chave
    setTimeout(() => {
      if (copiado.value === chave) copiado.value = ''
    }, 2000)
  } catch {
    // Sem permissão/HTTPS: o texto continua selecionável no bloco, só não copia sozinho.
  }
}

/** Mesmo realce de AuditoriaView.vue (chave/texto/número/booleano), pros exemplos de resposta. */
function realcarJson(valor) {
  const texto = JSON.stringify(valor, null, 2)
  const escapado = texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return escapado.replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    (trecho, texto, doisPontos, literal) => {
      if (texto) return doisPontos ? `<span class="json-chave">${texto}</span>${doisPontos}` : `<span class="json-texto">${texto}</span>`
      if (literal) return `<span class="json-literal">${literal}</span>`
      return `<span class="json-numero">${trecho}</span>`
    },
  )
}

const CODIGO_IMOVEL_EXEMPLO = 'PR-4106902-00B2EA81503E46B8BD95A7E35BBB8472'

const INDICADORES = [
  { campo: 'valorIcv', sigla: 'ICV', nome: 'Índice de Cobertura Vegetal Nativa', sentido: 'Quanto maior, melhor' },
  { campo: 'valorIrl', sigla: 'IRL', nome: 'Índice de Reserva Legal', sentido: 'Quanto maior, melhor (mínimo legal: 20%)' },
  { campo: 'valorIapp', sigla: 'IAPP', nome: 'Índice de Área de Preservação Permanente', sentido: 'Quanto maior, melhor' },
  { campo: 'valorIsap', sigla: 'ISAP', nome: 'Índice de Sobreposição com Áreas Protegidas', sentido: 'Quanto menor, melhor' },
  { campo: 'valorIae', sigla: 'IAE', nome: 'Índice de Área Embargada', sentido: 'Quanto menor, melhor' },
  { campo: 'valorIdesmat', sigla: 'IDESMAT', nome: 'Índice de Desmatamento', sentido: 'Quanto menor, melhor' },
  { campo: 'valorIfc', sigla: 'IFC', nome: 'Índice de Focos de Calor (focos por 1.000 ha)', sentido: 'Quanto menor, melhor' },
]

const RESPOSTA_IMOVEL_EXEMPLO = {
  codImovel: CODIGO_IMOVEL_EXEMPLO,
  indicadorVersaoId: 18234,
  municipioCodIbge: 4106902,
  municipio: 'Curitiba',
  areaHa: 2.17,
  geometriaWkt: 'POLYGON((-49.31 -25.45, -49.30 -25.45, -49.30 -25.44, -49.31 -25.45))',
  valorIcv: 18.4,
  valorIrl: 0,
  valorIrlDeficitHa: -0.43,
  valorIapp: 100,
  valorIappPassivoHa: 0,
  valorIsap: 0,
  valorIae: 0,
  valorIdesmat: 0,
  valorIfc: 0,
  dataPublicacao: '2026-11-29T22:43:32.058',
  rastreabilidade: [
    {
      hashVersao: 'a3f1c9...e02b',
      dataProcessamento: '2026-11-29T22:43:29.193',
      fonteDadoId: 3,
      fonteDadoNome: 'CAR - Imóveis (PR)',
      loteIngestaoId: 45,
    },
  ],
}

const RESPOSTA_LISTAGEM_EXEMPLO = {
  itens: [
    {
      codImovel: CODIGO_IMOVEL_EXEMPLO,
      municipioCodIbge: 4106902,
      municipio: 'Curitiba',
      areaHa: 2.17,
      valorIcv: 18.4,
      valorIrl: 0,
      valorIapp: 100,
      valorIsap: 0,
      valorIae: 0,
      valorIdesmat: 0,
      valorIfc: 0,
      dataPublicacao: '2026-11-29T22:43:32.058',
    },
  ],
  pagina: 0,
  tamanho: 50,
  total: 112,
}

const RESPOSTA_MUNICIPIOS_EXEMPLO = [
  {
    codIbge: 4106902,
    nome: 'Curitiba',
    qtdImoveis: 112,
    qtdImoveisComIntersecao: 2,
    areaTotalHa: 1316.97,
    valorIcv: 22.1,
    valorIrl: 3.4,
    valorIapp: 91.2,
    valorIsap: 0.8,
    valorIae: 0,
    valorIdesmat: 0,
    valorIfc: 0,
    valorIrlDeficitHa: -118.5,
    valorIappPassivoHa: -4.2,
  },
]

const RESPOSTA_ERRO_EXEMPLO = { erro: 'Token de acesso ausente ou invalido' }

function urlExemplo(caminho) {
  return `${BASE_URL}${caminho}`
}
</script>

<template>
  <div class="pagina-acesso">
    <router-link to="/admin/controle-acesso" class="link-voltar">← Administração</router-link>
    <header>
      <p class="etiqueta">ADMINISTRAÇÃO</p>
      <h1 class="titulo">Documentação da API Externa</h1>
      <p class="subtitulo">
        Endpoints para consultar os dados da Gold direto por fora do sistema (planilha, script,
        outro sistema), sem passar pelas telas. Autenticação por token — nunca login do Keycloak.
      </p>
    </header>

    <!-- Autenticação -->
    <section class="card-secao" aria-label="Autenticação">
      <h2 class="titulo-card">Autenticação</h2>
      <p class="paragrafo">
        Todo endpoint exige o parâmetro de query <code>token</code>. Não há cabeçalho
        <code>Authorization</code> nem cookie de sessão — o valor vai direto na URL, pensado
        pra funcionar de ferramentas simples (planilha, Insomnia/Postman, um script básico).
      </p>
      <p class="paragrafo">
        <strong>Como conseguir um token:</strong> só o perfil Administrador pode ter um. Um
        administrador libera a capacidade pra você em
        <router-link to="/admin/usuarios">Usuários</router-link> (campo "Ativar token"); com
        isso liberado, você mesmo gera o valor em
        <router-link to="/minha-conta">Minha conta</router-link>. O token não expira — só para
        de funcionar se você gerar outro (o anterior cai na hora), revogar, ou o administrador
        desligar a liberação.
      </p>
      <p class="aviso-leitura">
        O token vai na query string: evite colar o link em lugar público ou mandar por canal
        sem criptografia. Qualquer endpoint sem token, ou com token inválido/revogado, devolve
        <code>401</code> com <code>{{ '{"erro": "..."}' }}</code>.
      </p>
    </section>

    <!-- Endpoint 1: imóvel por código -->
    <section class="card-secao" aria-label="Imóvel por código">
      <div class="endpoint-cabecalho">
        <span class="metodo metodo--get">GET</span>
        <code class="caminho">/api/externo/v1/imoveis/{codImovel}</code>
      </div>
      <p class="paragrafo">
        Indicadores, geometria e <strong>rastreabilidade</strong> de um imóvel: não só o valor
        de cada índice, mas o hash de integridade do cálculo (<code>hashVersao</code>) e de
        quais fontes/lotes de ingestão ele veio — a prova de onde o dado se originou.
      </p>

      <h3 class="subtitulo-secao">Parâmetros</h3>
      <table class="tabela-parametros">
        <thead>
          <tr><th>Nome</th><th>Onde</th><th>Tipo</th><th>Obrigatório</th><th>Descrição</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><code>codImovel</code></td><td>caminho</td><td>texto</td><td>Sim</td>
            <td>Código CAR do imóvel. Exemplo: <code>{{ CODIGO_IMOVEL_EXEMPLO }}</code></td>
          </tr>
          <tr>
            <td><code>token</code></td><td>query</td><td>texto</td><td>Sim</td>
            <td>Token de acesso (ver seção Autenticação acima)</td>
          </tr>
        </tbody>
      </table>

      <h3 class="subtitulo-secao">Campos da resposta</h3>
      <table class="tabela-parametros">
        <thead><tr><th>Campo</th><th>Tipo</th><th>Descrição</th></tr></thead>
        <tbody>
          <tr><td><code>codImovel</code></td><td>texto</td><td>Código CAR do imóvel</td></tr>
          <tr><td><code>municipioCodIbge</code></td><td>número</td><td>Código IBGE do município</td></tr>
          <tr><td><code>municipio</code></td><td>texto</td><td>Nome do município</td></tr>
          <tr><td><code>areaHa</code></td><td>número</td><td>Área do imóvel, em hectares</td></tr>
          <tr><td><code>geometriaWkt</code></td><td>texto</td><td>Geometria do imóvel em WKT (Well-Known Text)</td></tr>
          <tr v-for="ind in INDICADORES" :key="ind.campo">
            <td><code>{{ ind.campo }}</code></td>
            <td>número ou nulo</td>
            <td>{{ ind.sigla }} — {{ ind.nome }}. {{ ind.sentido }}. Nulo = não calculado (não confundir com zero)</td>
          </tr>
          <tr><td><code>valorIrlDeficitHa</code></td><td>número ou nulo</td><td>Déficit (negativo) ou excedente (positivo) de Reserva Legal, em hectares</td></tr>
          <tr><td><code>valorIappPassivoHa</code></td><td>número ou nulo</td><td>Passivo de APP a recuperar, em hectares</td></tr>
          <tr><td><code>dataPublicacao</code></td><td>texto (data/hora ISO)</td><td>Quando esta versão do cálculo foi publicada na Gold</td></tr>
          <tr><td><code>rastreabilidade</code></td><td>lista</td><td>Uma linha por fonte/lote que entrou neste cálculo (ver abaixo)</td></tr>
        </tbody>
      </table>
      <table class="tabela-parametros">
        <caption>Cada item de <code>rastreabilidade</code></caption>
        <thead><tr><th>Campo</th><th>Tipo</th><th>Descrição</th></tr></thead>
        <tbody>
          <tr><td><code>hashVersao</code></td><td>texto</td><td>Hash (SHA-256) que amarra dado-fonte + regra de cálculo + resultado — comprova a integridade</td></tr>
          <tr><td><code>dataProcessamento</code></td><td>texto (data/hora ISO)</td><td>Quando o cálculo foi processado</td></tr>
          <tr><td><code>fonteDadoId</code></td><td>número</td><td>Id interno da fonte de dado</td></tr>
          <tr><td><code>fonteDadoNome</code></td><td>texto</td><td>Nome da fonte (ex.: "CAR - Imóveis (PR)")</td></tr>
          <tr><td><code>loteIngestaoId</code></td><td>número</td><td>Id do lote de ingestão daquela fonte</td></tr>
        </tbody>
      </table>

      <h3 class="subtitulo-secao">Exemplo</h3>
      <div class="bloco-url">
        <code>{{ urlExemplo(`/api/externo/v1/imoveis/${CODIGO_IMOVEL_EXEMPLO}?token=SEU_TOKEN`) }}</code>
        <button type="button" class="btn-secundario" @click="copiar(urlExemplo(`/api/externo/v1/imoveis/${CODIGO_IMOVEL_EXEMPLO}?token=SEU_TOKEN`), 'url-imovel')">
          {{ copiado === 'url-imovel' ? 'Copiado ✓' : 'Copiar' }}
        </button>
      </div>
      <pre class="json-conteudo" v-html="realcarJson(RESPOSTA_IMOVEL_EXEMPLO)"></pre>
      <p class="texto-fraco">Imóvel não encontrado: <code>404</code>, corpo vazio.</p>
    </section>

    <!-- Endpoint 2: listagem paginada -->
    <section class="card-secao" aria-label="Listagem de imóveis">
      <div class="endpoint-cabecalho">
        <span class="metodo metodo--get">GET</span>
        <code class="caminho">/api/externo/v1/imoveis</code>
      </div>
      <p class="paragrafo">
        Listagem resumida e paginada de imóveis (sem geometria nem rastreabilidade — pra isso,
        use o endpoint por código acima). Filtro opcional por município.
      </p>

      <h3 class="subtitulo-secao">Parâmetros</h3>
      <table class="tabela-parametros">
        <thead>
          <tr><th>Nome</th><th>Onde</th><th>Tipo</th><th>Obrigatório</th><th>Padrão</th><th>Descrição</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><code>token</code></td><td>query</td><td>texto</td><td>Sim</td><td>—</td>
            <td>Token de acesso</td>
          </tr>
          <tr>
            <td><code>municipioCodIbge</code></td><td>query</td><td>número</td><td>Não</td><td>todos</td>
            <td>Filtra só os imóveis deste código IBGE de município</td>
          </tr>
          <tr>
            <td><code>pagina</code></td><td>query</td><td>número</td><td>Não</td><td><code>0</code></td>
            <td>Página, começando em 0</td>
          </tr>
          <tr>
            <td><code>tamanho</code></td><td>query</td><td>número</td><td>Não</td><td><code>50</code></td>
            <td>Itens por página — máximo <code>200</code> (valor maior é limitado, não dá erro)</td>
          </tr>
        </tbody>
      </table>

      <h3 class="subtitulo-secao">Campos da resposta</h3>
      <table class="tabela-parametros">
        <thead><tr><th>Campo</th><th>Tipo</th><th>Descrição</th></tr></thead>
        <tbody>
          <tr><td><code>itens</code></td><td>lista</td><td>Imóveis da página — mesmos campos do resumo abaixo</td></tr>
          <tr><td><code>pagina</code></td><td>número</td><td>Página devolvida</td></tr>
          <tr><td><code>tamanho</code></td><td>número</td><td>Tamanho de página aplicado</td></tr>
          <tr><td><code>total</code></td><td>número</td><td>Total de imóveis que batem com o filtro (pra calcular quantas páginas existem)</td></tr>
        </tbody>
      </table>
      <table class="tabela-parametros">
        <caption>Cada item de <code>itens</code></caption>
        <thead><tr><th>Campo</th><th>Tipo</th><th>Descrição</th></tr></thead>
        <tbody>
          <tr><td><code>codImovel</code></td><td>texto</td><td>Código CAR do imóvel</td></tr>
          <tr><td><code>municipioCodIbge</code></td><td>número</td><td>Código IBGE do município</td></tr>
          <tr><td><code>municipio</code></td><td>texto</td><td>Nome do município</td></tr>
          <tr><td><code>areaHa</code></td><td>número</td><td>Área, em hectares</td></tr>
          <tr v-for="ind in INDICADORES" :key="'resumo-' + ind.campo">
            <td><code>{{ ind.campo }}</code></td><td>número ou nulo</td><td>{{ ind.sigla }}</td>
          </tr>
          <tr><td><code>dataPublicacao</code></td><td>texto (data/hora ISO)</td><td>Quando esta versão foi publicada</td></tr>
        </tbody>
      </table>

      <h3 class="subtitulo-secao">Exemplo</h3>
      <div class="bloco-url">
        <code>{{ urlExemplo('/api/externo/v1/imoveis?token=SEU_TOKEN&municipioCodIbge=4106902&pagina=0&tamanho=50') }}</code>
        <button type="button" class="btn-secundario" @click="copiar(urlExemplo('/api/externo/v1/imoveis?token=SEU_TOKEN&municipioCodIbge=4106902&pagina=0&tamanho=50'), 'url-lista')">
          {{ copiado === 'url-lista' ? 'Copiado ✓' : 'Copiar' }}
        </button>
      </div>
      <pre class="json-conteudo" v-html="realcarJson(RESPOSTA_LISTAGEM_EXEMPLO)"></pre>
    </section>

    <!-- Endpoint 3: indicadores por município -->
    <section class="card-secao" aria-label="Indicadores por município">
      <div class="endpoint-cabecalho">
        <span class="metodo metodo--get">GET</span>
        <code class="caminho">/api/externo/v1/municipios</code>
      </div>
      <p class="paragrafo">
        Os 7 indicadores agregados por município — <strong>média ponderada pela área</strong>
        dos imóveis (não média simples): um município com uma fazenda de 10 mil hectares e
        cinquenta sítios de 2 hectares teria resultados bem diferentes nos dois jeitos de
        calcular, e pra indicador ambiental o que importa é o território, não a contagem de
        proprietários. Sem paginação — só os municípios com pelo menos 1 imóvel publicado.
      </p>

      <h3 class="subtitulo-secao">Parâmetros</h3>
      <table class="tabela-parametros">
        <thead><tr><th>Nome</th><th>Onde</th><th>Tipo</th><th>Obrigatório</th><th>Descrição</th></tr></thead>
        <tbody>
          <tr><td><code>token</code></td><td>query</td><td>texto</td><td>Sim</td><td>Token de acesso</td></tr>
        </tbody>
      </table>

      <h3 class="subtitulo-secao">Campos da resposta (lista, um item por município)</h3>
      <table class="tabela-parametros">
        <thead><tr><th>Campo</th><th>Tipo</th><th>Descrição</th></tr></thead>
        <tbody>
          <tr><td><code>codIbge</code></td><td>número</td><td>Código IBGE do município</td></tr>
          <tr><td><code>nome</code></td><td>texto</td><td>Nome do município</td></tr>
          <tr><td><code>qtdImoveis</code></td><td>número</td><td>Quantos imóveis publicados neste município</td></tr>
          <tr><td><code>qtdImoveisComIntersecao</code></td><td>número</td><td>Quantos cruzam alguma área protegida, embargo, desmatamento ou foco de calor (ISAP, IAE, IDESMAT ou IFC maior que zero)</td></tr>
          <tr><td><code>areaTotalHa</code></td><td>número</td><td>Soma da área de todos os imóveis, em hectares — dá o contexto do tamanho do recorte</td></tr>
          <tr v-for="ind in INDICADORES" :key="'mun-' + ind.campo">
            <td><code>{{ ind.campo }}</code></td>
            <td>número ou nulo</td>
            <td>{{ ind.sigla }} médio do município, ponderado pela área. {{ ind.sentido }}</td>
          </tr>
          <tr><td><code>valorIrlDeficitHa</code></td><td>número ou nulo</td><td>Soma do déficit/excedente de Reserva Legal dos imóveis do município, em hectares</td></tr>
          <tr><td><code>valorIappPassivoHa</code></td><td>número ou nulo</td><td>Soma do passivo de APP a recuperar dos imóveis do município, em hectares</td></tr>
        </tbody>
      </table>

      <h3 class="subtitulo-secao">Exemplo</h3>
      <div class="bloco-url">
        <code>{{ urlExemplo('/api/externo/v1/municipios?token=SEU_TOKEN') }}</code>
        <button type="button" class="btn-secundario" @click="copiar(urlExemplo('/api/externo/v1/municipios?token=SEU_TOKEN'), 'url-municipios')">
          {{ copiado === 'url-municipios' ? 'Copiado ✓' : 'Copiar' }}
        </button>
      </div>
      <pre class="json-conteudo" v-html="realcarJson(RESPOSTA_MUNICIPIOS_EXEMPLO)"></pre>
    </section>

    <!-- Erros -->
    <section class="card-secao" aria-label="Erros">
      <h2 class="titulo-card">Erros</h2>
      <table class="tabela-parametros">
        <thead><tr><th>Status</th><th>Quando</th><th>Corpo</th></tr></thead>
        <tbody>
          <tr>
            <td><code>401</code></td>
            <td>Sem <code>token</code>, token inválido, revogado, ou o administrador desligou a liberação</td>
            <td><pre class="json-conteudo json-conteudo--inline" v-html="realcarJson(RESPOSTA_ERRO_EXEMPLO)"></pre></td>
          </tr>
          <tr>
            <td><code>404</code></td>
            <td>Imóvel não encontrado (só no endpoint por código)</td>
            <td>Corpo vazio</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped src="../styles/views/DocumentacaoApiView.css"></style>
