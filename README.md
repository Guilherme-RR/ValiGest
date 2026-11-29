# ValiGest · Controle de validade e estoque
## Demonstração no GitHub Pages
A versão em `docs/` está pronta para publicação. Os dados de exemplo usam datas relativas ao primeiro acesso. Cada navegador mantém seu estoque no armazenamento local; limpar os dados do site remove os lançamentos da demonstração. O banco SQLite pertence à versão com servidor, e os estoques das duas versões são independentes.

1. Envie o conteúdo desta pasta para a raiz de um repositório público. A pasta docs deve estar ao lado de frontend e backend.
2. Em Settings → Pages → Build and deployment, escolha Deploy from a branch, main e /docs. Clique em Save.
3. Aguarde a publicação e abra Visit site. Use esse endereço como link da aplicação.

Para atualizar a demonstração depois de editar o código, execute no diretório frontend: `npm ci` e `npx vite build --mode pages --base ./ --outDir ../docs --emptyOutDir`. Envie a pasta docs atualizada para o GitHub.

## Versão com servidor e SQLite

Controle de estoque físico por lote, com validade, alertas e sugestões de promoção.

## Executar no computador
Instale Node.js 22 ou 24 com npm. Extraia o ZIP e abra a pasta do projeto no VS Code. Abra dois terminais nessa pasta.

**Terminal 1 — backend**
```sh
cd backend
npm ci
npm run dev
```

**Terminal 2 — frontend**
```sh
cd frontend
npm ci
npm run dev
```

Abra o endereço Local indicado pelo Vite (normalmente http://localhost:5173). Mantenha os dois terminais abertos. A API usa a porta 3333. A instalação inicial das dependências requer internet.

## Uso
O banco SQLite fornecido contém os registros do projeto. As datas e os saldos determinam o que aparece no painel. O seletor de perfil é uma simulação para a atividade. A API registra os avisos de e-mail no terminal. As sugestões de promoção servem de referência para a equipe.

Leia o Manual_ValiGest.pdf que acompanha o projeto para conhecer as três telas.
