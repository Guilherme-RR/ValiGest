# ValiGest

Sistema acadêmico de controle de estoque por lote. A equipe pode registrar entradas, saídas e descartes, consultar saldos e identificar lotes próximos do vencimento. O painel sugere um desconto conforme a validade.

## Integrantes do Projeto:

- Guilherme Rafael Rosa
- Miguel Pira Córdoba
- Vinícius Augusto Boti Pereira

## Acesso e documentação

**[Abrir o ValiGest](https://guilherme-rr.github.io/ValiGest/)**

No primeiro acesso, a demonstração cria quatro lotes com datas relativas ao dia da visita.

- [Manual do Usuário (PDF)](./Manual_Usuario_ValiGest.pdf) — primeiro acesso, cadastro, movimentações, alertas e dúvidas frequentes.
- [Manual do Sistema (PDF)](./Manual_do_Sistema_ValiGest.pdf) — arquitetura, publicação, instalação local, API, perfis e recuperação do banco.

| Ambiente | Como executa | Onde ficam os dados |
| --- | --- | --- |
| Demonstração no GitHub Pages | O navegador carrega a interface compilada em `docs/` e executa as regras de estoque. | Armazenamento local de cada navegador. Limpar os dados do site remove os lançamentos da demonstração. |
| Versão local com SQLite | A interface React envia operações à API Express no Node.js. | Arquivo SQLite do backend. O caminho padrão é `backend/valigest.db` quando a API é iniciada dentro de `backend/`. |

Os estoques dos dois ambientes são independentes. Os perfis **OPERADOR**, **GERENTE** e **ADMIN** são simulados. Gerente e administrador têm as mesmas permissões, incluindo o ajuste das faixas de validade por produto.

## Manter a publicação no GitHub Pages

A origem da publicação é a pasta **/docs** da branch **main**. Para atualizar apenas o README ou os manuais, envie os arquivos da raiz ao repositório. Para publicar mudanças nas telas ou nas regras compartilhadas, execute estes comandos a partir da raiz, no PowerShell:

```powershell
cd frontend
npm.cmd ci
npx.cmd vite build --mode pages --base ./ --outDir ../docs --emptyOutDir
```

O comando recria o conteúdo de `docs/`. Mantenha os PDFs na raiz. Envie o código alterado e a pasta compilada no mesmo commit. Depois da publicação, abra o site e teste uma movimentação.

## Executar a versão com SQLite no Windows

Use Node.js 22 ou 24 com npm. Abra dois terminais na pasta do projeto. Recomendamos usar o Visual Studio Code.

**Terminal do backend**

```powershell
cd backend
npm.cmd ci
npm.cmd run dev
```

**Terminal do frontend**

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Abra o endereço Local indicado pelo Vite, normalmente `http://localhost:5173`. A API usa a porta 3333. A primeira instalação requer internet. Nos próximos usos, execute apenas `npm.cmd run dev` em cada pasta. Para encerrar, pressione Ctrl+C nos dois terminais. Em outros shells com npm disponível, use `npm` e `npx` sem o sufixo `.cmd`.

Se a instalação do backend no Windows tentar compilar `better-sqlite3` e falhar, confirme a versão e a arquitetura do Node. Na configuração Windows x64 usada neste projeto, é possível testar o binário pré-compilado em um terminal dentro de `backend/`:

```powershell
npm.cmd ci --include=dev --ignore-scripts
node -e "const db = require('better-sqlite3')(':memory:'); console.log(db.prepare('SELECT 1 AS ok').get())"
```

Se aparecer `{ ok: 1 }`, inicie a API com `npm.cmd run dev`.
