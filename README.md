# Mapa Conceitual Automático

Sistema local em HTML, CSS e JavaScript para automatizar a montagem de mapas conceituais.

## Como usar
1. Abra `index.html` no navegador.
2. Digite o assunto principal.
3. Insira os objetivos de estudo, um por linha.
4. Cole suas anotações.
5. Clique em **Gerar mapa automaticamente**.
6. Arraste as caixas, edite com duplo clique e ajuste os verbos clicando sobre eles.
7. Use **Exportar PNG** para salvar uma imagem do mapa.

## Regras implementadas
- Cada caixa tem no máximo 4 palavras.
- As relações usam verbos de ligação.
- Os objetivos viram ramos principais.
- As anotações são agrupadas por semelhança com cada objetivo.
- O sistema reconhece padrões simples de causa, composição, classificação, ativação, redução, associação e exemplo.

## Observação
A versão funciona 100% no navegador e não usa API externa. Por isso, a interpretação do texto é baseada em regras. Uma futura versão pode ser conectada a uma IA para compreender textos mais complexos.
