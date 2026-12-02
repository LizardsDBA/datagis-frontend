import { describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import DocumentacaoApiView from './DocumentacaoApiView.vue'

const stubs = { global: { stubs: { 'router-link': RouterLinkStub } } }

function montar() {
  return mount(DocumentacaoApiView, stubs)
}

describe('DocumentacaoApiView', () => {
  it('mostra o título e o link de volta para a Administração', () => {
    const wrapper = montar()
    expect(wrapper.find('h1.titulo').text()).toBe('Documentação da API Externa')
    const voltar = wrapper.findAllComponents(RouterLinkStub).find((l) => l.classes().includes('link-voltar'))
    expect(voltar.text()).toBe('← Administração')
    expect(voltar.props('to')).toBe('/admin/controle-acesso')
  })

  it('documenta os 3 endpoints, todos GET, com o caminho certo', () => {
    const wrapper = montar()
    const cabecalhos = wrapper.findAll('.endpoint-cabecalho')
    expect(cabecalhos).toHaveLength(3)

    const caminhos = cabecalhos.map((c) => c.find('.caminho').text())
    expect(caminhos).toEqual([
      '/api/externo/v1/imoveis/{codImovel}',
      '/api/externo/v1/imoveis',
      '/api/externo/v1/municipios',
    ])
    cabecalhos.forEach((c) => expect(c.find('.metodo--get').text()).toBe('GET'))
  })

  it('explica a autenticação por token e onde liberar/gerar', () => {
    const wrapper = montar()
    const texto = wrapper.text()
    expect(texto).toContain('Autenticação')
    expect(texto).toContain('token')
    const links = wrapper.findAllComponents(RouterLinkStub).map((l) => l.props('to'))
    expect(links).toContain('/admin/usuarios')
    expect(links).toContain('/minha-conta')
  })

  it('tem uma tabela de parâmetros e de campos de resposta por endpoint', () => {
    const wrapper = montar()
    const tabelas = wrapper.findAll('.tabela-parametros')
    // Autenticação não tem tabela; 3 endpoints com parâmetros + resposta (o 1º tem uma 3ª,
    // de rastreabilidade) + a seção de Erros.
    expect(tabelas.length).toBeGreaterThanOrEqual(7)

    const parametrosImovel = tabelas[0]
    expect(parametrosImovel.text()).toContain('codImovel')
    expect(parametrosImovel.text()).toContain('token')
  })

  it('lista os 7 indicadores nos campos de resposta do imóvel', () => {
    const wrapper = montar()
    const texto = wrapper.text()
    ;['ICV', 'IRL', 'IAPP', 'ISAP', 'IAE', 'IDESMAT', 'IFC'].forEach((sigla) => {
      expect(texto).toContain(sigla)
    })
  })

  it('mostra um exemplo de JSON realçado por endpoint', () => {
    const wrapper = montar()
    const exemplos = wrapper.findAll('.json-conteudo')
    expect(exemplos.length).toBeGreaterThanOrEqual(4)
    expect(wrapper.html()).toContain('json-chave')
    expect(wrapper.html()).toContain('CAR - Imóveis (PR)')
  })

  it('copia a URL de exemplo pro clipboard e mostra "Copiado"', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    const wrapper = montar()

    const botaoCopiar = wrapper.findAll('.bloco-url button').at(0)
    await botaoCopiar.trigger('click')
    await wrapper.vm.$nextTick()

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining('/api/externo/v1/imoveis/'),
    )
    expect(wrapper.text()).toContain('Copiado')
  })

  it('documenta os erros 401 e 404', () => {
    const wrapper = montar()
    const secaoErros = wrapper.findAll('.card-secao').at(-1)
    expect(secaoErros.text()).toContain('401')
    expect(secaoErros.text()).toContain('404')
    expect(secaoErros.text()).toContain('Token de acesso ausente ou invalido')
  })
})
