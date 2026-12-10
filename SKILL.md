---
name: analise-condenacao-pena
description: Robô diário de análise da condenação do Pena Carvalho (carteira Vivo). Todo dia, pega no eLaw as PAs de sentença das células Vivo e Vivo ES que estão em "Análise de Recurso" (etapa de dispensa recursal) e nunca apareceram numa planilha anterior (controle de carga), baixa a decisão numa pasta por número de processo e preenche, na planilha Análise de Condenações (uma por célula), litigância de má-fé (só condenação expressa), expedição de ofício, sentença justa/injusta (sugestão de dispensa + Interpor Recurso) e advogado monitorado (lista da Vivo), com trecho e página. Use sempre que o Pablo ou a equipe do Pena Carvalho pedirem para rodar, testar ou retomar a análise de condenações, a planilha diária de dispensa recursal ou o robô de má-fé/ofício/sentença justa/advogado monitorado, mesmo sem citar a skill. NÃO use para acórdãos, outros clientes, outros relatórios do eLaw, para preencher ou alterar PAs no eLaw, nem para peticionar.
---

# Análise de condenações · Pena Carvalho (Vivo) — execução diária

O robô entrega, por dia, a planilha "Análise de Condenações" só com as **PAs de sentença na etapa de dispensa recursal (status "Análise de Recurso")** que **nunca apareceram numa planilha anterior**. Sai **uma planilha por célula**: uma da Vivo e outra da Vivo ES. Elas seguem para a empresa validar a dispensa ou o recurso.

Colunas que o relatório traz vazias e o robô preenche:
- **Condenação em litigância de má-fé**: "Sim" só com condenação expressa. Indícios, advertências e menções vão para o detalhe.
- **Expedição de ofício.**
- **Sentença justa/injusta**: "Justa" ou "Injusta", pela conclusão que o advogado escreveu na Observação da PA. A marca de sugestão de dispensa e o "Interpor Recurso ?" ficam como apoio.
- **Advogado bloqueado/monitorado**: pela lista da Vivo.
- **Adv. da parte autora.**
- **Parecer**: o campo Parecer da PA, que é o resumo do caso gravado pelo eLaw.
- **Opinativo da Empresa**: a Observação da PA, que a equipe chama de "Resumo Opinativo". As duas colunas foram pedidas pelo escritório em 09/12/2026.

Junto vão colunas de apoio (trecho, página, conclusão do advogado, sugestão, recurso, fonte do advogado, situação), uma aba **Resumo** e uma pasta por processo com os documentos da PA.

O escopo é `~/Projetos Claude/m2-digital-brand/proposal-template/pena-robo-analise-condenacao/`. A versão em vigor é a **v1.2**, de 12/11/2026: uma planilha por célula e o controle de carga (página 14 do escopo). O escritório a **validou em 26/11/2026**, com duas definições: a comunicação de custas à Procuradoria (Cadin) não conta como ofício, e a produção roda a base toda, sem o limite de 20 linhas. A v1.0 e a v1.1, ambas de 11/11/2026, ficaram guardadas com o sufixo da versão. A proposta comercial está na mesma pasta. Se o escritório mudar uma regra, ajuste aqui, nos scripts e no escopo.

## Regras fixas

- **Login é da pessoa.** O robô abre uma janela própria do Chrome, e a pessoa entra no eLaw nela. Não peça, não digite e não grave senha, código ou cookie.
- **Só leitura no eLaw.** Exportar relatórios e baixar documentos são as únicas ações. Nunca preencha, conclua ou altere PA, prazo, processo ou documento. Nunca use "Alterar" ou "Excluir Documento", nem salve ou edite modelo de relatório.
- **Sessão única.** Durante a execução, ninguém deve entrar no eLaw com o mesmo usuário em outro navegador: a sessão do robô pode cair. Se cair, os scripts param e dizem; depois do login, o mesmo comando continua de onde parou.
- **Só sentença.** Acórdãos não entram nesta planilha (definido pelo escritório).
- **Toda resposta da IA tem prova.** Um "Sim" de má-fé ou ofício precisa de trecho literal e página. Sem isso, a linha vai para "conferir".
- **Sem invenção.** Campo sem fonte fica vazio, com o motivo em Observações.
- **Controle de carga: uma PA aparece uma vez só.** Toda PA que sai numa planilha é registrada em `…/_historico.json` com a data. Se ela continuar em Análise de Recurso nos dias seguintes, não aparece de novo. Só entra na planilha (e no controle) a linha analisada de ponta a ponta, coletada no eLaw e lida pela IA. Linha com falha, não coletada ou sem leitura da IA fica fora, vai para as ocorrências do Resumo e volta na próxima execução. Rodar de novo o mesmo lote no mesmo dia mantém as PAs dele. Nunca apague nem edite o `_historico.json` à mão.
- **Dados fora do vault.** Lotes, PDFs e planilhas ficam em `~/Projetos Claude/Análise de Condenações/<AAAA-MM-DD>/` (ou na pasta que o escritório indicar), nunca no Segundo Cérebro nem no repositório da skill.
- **Produção sem limite de linhas.** Desde a primeira execução, o robô roda a base toda, isto é, todas as PAs em Análise de Recurso que nunca saíram numa planilha (validação de 26/11/2026). O `coletar.mjs --limite N` fica só para testes.
- **Registro de diagnóstico, nunca apagado.** Cada execução guarda em `<lote>/_log/<data e hora> <etapa>/` uma cópia de tudo o que baixou ou gerou: os dois relatórios como vieram do eLaw, a página de cada PA no momento da coleta e cada versão das planilhas. Em `<base>/_log/pas.jsonl` fica uma linha por PA em cada etapa: o que o eLaw mostrou (status, resultado, cadastro, última atualização, quando a PA entrou em Análise de Recurso) e por que ela entrou ou ficou fora. Não apague nem edite esses arquivos. Testes com `--sem-historico` não entram no registro.
- **Histórico de testes não entra na produção.** Se a pasta dos lotes tiver um `_historico.json` de testes, renomeie-o para `_historico-testes-<data>.json` antes da primeira execução em produção. Sem isso, as PAs dos testes ficariam de fora.

## Pré-requisitos

- Node 22.12 ou mais novo, os pacotes da skill (puppeteer-core e exceljs), o `pdftotext` (Poppler) e o Google Chrome. O **passo 0** confere e instala esses itens antes de cada execução.
- Acesso ao eLaw do Pena Carvalho (`penacarvalho.elawio.com.br`) com usuário que veja as células Vivo e Vivo ES e o módulo de relatórios.
- Lista de monitorados da Vivo no modelo **"RELATÓRIO SIMPLES ADVOGADOS MONITORADOS NACIONAL"** (aba "Lista Advs"). Use sempre esse modelo. A versão em uso fica em `~/Projetos Claude/Análise de Condenações/_lista-monitorados/`; quando a Vivo mandar outra, substitua o arquivo.

Scripts em `scripts/`, rodados da pasta da skill. Prompts e formato da resposta da IA em `references/prompts.md`.

## Fluxo diário

### 0. Preparar o computador (sempre, antes de qualquer outro passo)

```bash
node scripts/preparar.mjs
```

O script confere sete itens: Node, pacotes da skill, pdftotext, Google Chrome, pasta dos lotes, lista de monitorados e acesso ao eLaw. Ele instala o que faltar:
- pacotes, pelo `npm ci`;
- Poppler e Chrome, pelo Homebrew no Mac ou pelo winget no Windows;
- pasta dos lotes, que ele cria.

O que fazer com o resultado:
- **`PRONTO`:** siga para o passo 1.
- **`FALTA`** (código de saída 1): **não rode o robô.** Resolva cada item como o script indica e rode o passo 0 de novo. Peça à pessoa o que depende dela: senha do computador para instalar, Homebrew ausente ou lista da Vivo.
- **Sem o comando `node`:** instale o Node antes (Mac: `brew install node`; Windows: `winget install --id OpenJS.NodeJS.LTS --exact`), abra um terminal novo e rode o passo 0.
- **Só conferir, sem instalar:** use `--so-verificar`.
- **Pasta ou lista fora do padrão:** use `--base` e `--monitorados`.

Por que o passo é obrigatório: sem o pdftotext, o robô não para. Ele trata toda decisão como digitalizada, e a análise piora sem aviso. No Windows, o winget aceita os termos de licença do Chrome e do Poppler ao instalar.

### 1. Abrir a janela e o login

```bash
node scripts/sessao.mjs abrir          # em segundo plano (run_in_background)
node scripts/sessao.mjs esperar-login  # avise a pessoa para entrar no eLaw na janela que abriu
```

### 2. Montar o lote do dia

```bash
node scripts/exportar.mjs --diario
```

O lote vai para `~/Projetos Claude/Análise de Condenações/<hoje>/`. O script:
1. Exporta **"PA'S- Análise de Recurso"** (pasta PA), com Célula = Vivo e Vivo ES. Ele lista as PAs em status "Análise de Recurso", com o ID da PA. O robô usa o modelo padrão. Se ele falhar no eLaw (como até o fim de novembro de 2026, com "coluna configurada 'AdvogadoAdverso'"), o script passa sozinho para a cópia global ("Cópia - PA'S- Análise de Recurso").
2. Fica só com as de resultado **Sentença** e tira as que já saíram numa planilha de dia anterior (controle de carga). Mostra a conta por célula: de sentença, já enviadas, novas. Use `--incluir-anteriores` só para reprocessar de propósito.
3. Exporta o **"Análise de Condenações"** (Período de Preenchimento: do cadastro da PA mais antiga até hoje) e fica só com as linhas dessas PAs, pelo número do processo.

Sem PA nova, o lote fica vazio, e o dia termina aí. Se a exportação falhar, peça à pessoa que exporte à mão e rode com `--arquivo-recurso <xlsx> --arquivo-condenacoes <xlsx>`.

### 3. Coletar PA, documentos e advogado

```bash
node scripts/coletar.mjs --lote "<lote>"
```

Para cada linha, o script:
- vai direto ao detalhe da PA, pelo ID, e confere a data de publicação. Uma linha de outra sentença do mesmo processo vira `descartada` e não entra na planilha;
- lê o Status, o "Interpor Recurso ?" (nessa etapa, "Aguardando Análise") e a **sugestão de dispensa do escritório**. A sugestão só aparece no histórico da PA, como "Is Sugestao Dispensa Recursal M T A … para 'True'/'False'". Na tela do escritório, o nome é "Sugestão Dispensa Recursal Pena Carvalho?";
- baixa os quadros Documentos e Documentos Anexados para `Processos/<número do processo>/` e separa o inteiro teor;
- lê o advogado no campo Advogado Adverso e no quadro "Partes / Advogados" da decisão;
- grava o texto em `textos/<linha>.txt`.

Se o comando for rodado de novo no mesmo lote, ele tenta outra vez as linhas com falha, até 3 vezes. Linha que continua com falha fica fora da planilha e volta no lote do dia seguinte.

### 4. Ler as decisões (IA)

```bash
node scripts/ia_lotes.mjs --lote "<lote>" --tamanho 8
```

Para cada lote listado, abra um **subagente** (Agent, general-purpose), vários em paralelo (até 4), com este pedido:

> Leia `<pasta da skill>/references/prompts.md` e siga-o à risca. Lote `<lote>`. Linhas: `<n1, n2, …>`. Para cada linha, leia `<lote>/textos/<n>.txt` (ou o PDF indicado, se o texto disser PDF SEM TEXTO), aplique o Prompt 1, o Prompt 2 e o Prompt 3, liste os advogados da parte autora e grave `<lote>/ia/<n>.json` no formato do arquivo. Não grave nada além desses arquivos e não altere os textos. No fim, responda só com as linhas gravadas e as que tiveram problema, com o motivo.

Não leia as decisões na conversa principal. Rode `ia_lotes.mjs` de novo até zerar.

### 5. Montar a planilha

```bash
node scripts/gerar_planilha.mjs --lote "<lote>" --monitorados "~/Projetos Claude/Análise de Condenações/_lista-monitorados/RELATÓRIO SIMPLES ADVOGADOS MONITORADOS NACIONAL.xlsx"
```

Sai **uma planilha por célula**:
- `Planilhas/Análise de Condenações - Vivo - <lote>.xlsx`;
- `Planilhas/Análise de Condenações - Vivo ES - <lote>.xlsx`.

Cada uma tem só as PAs analisadas da célula e uma aba Resumo própria. O Resumo tem os números, as ocorrências (linhas que ficaram fora e voltam na próxima execução) e o **controle de carga**: as PAs que continuam em Análise de Recurso e já saíram antes, com a data. Célula sem PA nova no dia não gera planilha; diga isso no relato. As PAs que saíram nas planilhas entram no controle de carga (`_historico.json`). Para teste, use `--sem-historico` e `--pasta-saida <pasta>`. No modo por período, o relatório não traz a célula, e sai uma planilha só, "Vivo e Vivo ES".

**Regras de classificação (definidas na v1.1, ajustadas em 09/12/2026):**
- **Sentença justa/injusta:** vale primeiro a **conclusão do advogado na Observação da PA**, lida pela IA no Prompt 3.
  - DISPENSA → **Justa**; RECORRER → **Injusta**.
  - Se a marca de sugestão ou o "Interpor Recurso ?" apontarem o contrário, vale a Observação e a linha vai para **conferir**, com as duas informações em "Sentença justa · motivo".
  - Isso foi decidido em 09/12/2026. Nesse dia, em 2 de 4 PAs de MG, a advogada marcou "sugestão = Não" e escreveu na Observação que recomendava a dispensa; a planilha da equipe seguia o texto.
  - Sem conclusão na Observação (vazia ou ambígua), vale a regra da marca:

| Sugestão de dispensa (escritório) | Interpor Recurso ? | Coluna |
|---|---|---|
| Sim | diferente de Sim | **Justa** |
| diferente de Sim | Sim | **Injusta** |
| Não | diferente de Sim | **Injusta** (o escritório sugere recorrer) |
| Sim | Sim | em branco, conferir (conflito) |
| sem registro | diferente de Sim | em branco, conferir |

- **Má-fé:** "Sim" só com condenação expressa. Indícios, advertências, menções e pedidos rejeitados aparecem só em "Má-fé · detalhe".
- **Ofício:** "Sim" sem trecho, ou com justificativa "DÚVIDA:", vai para conferir. A comunicação de custas em aberto à Procuradoria (Cadin, dívida ativa) conta como **Não** (validação de 26/11/2026); o trecho aparece em "Ofício · detalhe" como "não conta como ofício".
- **Advogado monitorado:**
  - O robô junta os advogados de quatro fontes: a coluna "ADV. DA PARTE AUTORA" do próprio relatório (desde 09/12/2026), o campo Advogado Adverso do processo, o cabeçalho da decisão e a leitura da IA.
  - Compara primeiro a OAB e depois o nome completo. Nome de uma palavra só não é comparado.
  - **Advogado não encontrado nunca fica em branco** (pedido de 09/12/2026):
    - Quando nenhuma das quatro fontes traz advogado, a linha sai com "ALERTA: advogado não encontrado" em monitorado e "ALERTA: não encontrado no eLaw nem na decisão" em Adv. da parte autora, as duas células destacadas.
    - "Advogado · fonte" diz o que cada fonte trouxe. A linha vai para conferir, e o Resumo lista o caso nas ocorrências.
    - O normal é faltar o cadastro do Advogado Adverso no processo do eLaw.
    - Nome de uma palavra só, sem OAB, sai "ALERTA: nome incompleto para comparar".
  - **Todo advogado da lista conta como monitorado**, ATIVO ou INATIVO: a situação da planilha é ignorada (decisão de 09/12/2026). Antes, só ATIVO contava.
  - "ATERMAÇÃO" no campo Advogado Adverso do eLaw quer dizer parte sem advogado (Juizado). Sem advogado nas outras fontes, a linha fica "Não" e "Sem advogado (atermação)" (definido em 27/11/2026). Se a decisão citar advogado, ele é comparado normalmente e a linha ganha uma observação.

### 6. Entregar

- Rode `node scripts/sessao.mjs fechar`.
- Relate em linguagem simples, pelas abas Resumo, **por célula**:
  - PAs em Análise de Recurso, novas e já enviadas em dias anteriores (não repetidas);
  - linhas concluídas, para conferir e com falha;
  - Justa e Injusta;
  - "Sim" de cada coluna;
  - ocorrências e o tratamento de cada uma.
- Entregue os arquivos `.xlsx`, um por célula (nunca Artifact).

## Diagnóstico: por que uma PA entrou num dia e não em outro

Quando alguém perguntar por que uma PA não apareceu no dia esperado (ou apareceu depois), rode:

```bash
node scripts/diagnostico.mjs --pa <id da PA>          # ou --processo <número>, ou --pasta <sequencial, como a equipe chama>
node scripts/diagnostico.mjs --dia <AAAA-MM-DD>        # retrato de um dia: cada PA do relatório e o que aconteceu com ela
```

Só lê arquivos, sem abrir o eLaw. Mostra, dia a dia, se a PA estava no relatório de Análise de Recurso, com status, resultado e datas, e o que o robô decidiu em cada etapa. Também mostra quando a PA saiu numa planilha. Nos lotes anteriores ao registro (antes de 02/12/2026), a linha do tempo é reconstruída a partir do relatório guardado em `Planilhas/` e do `controle.json`.

Causas que já aparecem assim:
- **"resultado da PA não preenchido":** a PA entrou em Análise de Recurso antes de o escritório preencher o Resultado. O robô só pega sentença e por isso a deixou de fora; ela entra no dia em que o resultado for preenchido. Em 11/11 havia 1 caso e em 27/11, 2.
- **"sem linha no Análise de Condenações":** a PA estava na etapa, mas o outro relatório ainda não trazia a linha dela. Ela volta na execução seguinte.
- **"não estava no relatório":** a PA entrou na etapa depois do horário da execução. Compare a última atualização com o horário do exportar.
- **"falha" ou "decisão não lida pela IA":** a linha ficou fora da planilha e entrou no dia seguinte.

Explique a causa em linguagem simples, com o dia e o horário de cada passo.

## Execução diária e agendamento

O escritório pediu execução **diária**, por causa dos prazos recursais. O robô depende do login de uma pessoa no eLaw, então o agendamento serve para lembrar e preparar, não para rodar sem ninguém. Uma tarefa agendada do Claude no horário combinado:
1. prepara o computador (passo 0) e para se faltar algo;
2. abre a janela;
3. pede o login;
4. segue os passos 2 a 6.

Combine o horário e quem faz o login com o escritório. O Pablo decide antes de criar a tarefa.

## Tempo e volume

- Em 11/11/2026 havia 11 PAs em Análise de Recurso: 10 de sentença e 1 sem resultado. As duas exportações levaram cerca de 1 minuto.
- A coleta leva cerca de 25 s por PA. A IA, cerca de 1 minuto por lote de 5 decisões, com uns 18 mil tokens por linha.
- O volume diário é pequeno: as PAs ficam nessa etapa só até a empresa validar.

## Limites conhecidos

- **Modelo padrão do "PA'S- Análise de Recurso":** falhou no eLaw até o fim de novembro de 2026 (erro na coluna "Advogado da Outra Parte"). Em 09/12/2026 voltou a exportar, e o robô passou a usá-lo sem mudança no código. A cópia global continua como reserva, se o erro voltar.
- **Sugestão de dispensa:** só no histórico da PA. Se o eLaw mudar o texto do log, a sugestão fica "sem registro", e a sentença justa, em branco para conferir.
- **"Tipo de análise":** campo dinâmico da PA (hoje sempre "Viabilidade Recursal" nessa etapa). Fica registrado nas colunas de apoio, mas não filtra.
- **PA sem linha no Análise de Condenações** (preenchimento fora do período ou relatório desatualizado): vai para as ocorrências do Resumo, fica fora da planilha e volta na próxima execução.
- O "SENTENÇA INTEIRO TEOR" pode vir digitalizado. A PA costuma ter também a "DECISÃO INTEGRAL", e o robô fica com o documento que tem texto.
- O quadro "Partes / Advogados" pode ter corréus. Só vale o polo ativo. Decisões do eproc não trazem o quadro.
- Os campos de data do filtro são só leitura. As datas são escolhidas no calendário, e o resumo da tela é conferido antes de exportar.
- O modo antigo, por período e com todas as PAs, continua disponível para teste: `exportar.mjs --lote <pasta> --todas-do-periodo --de dd/mm/aaaa --ate dd/mm/aaaa`.
