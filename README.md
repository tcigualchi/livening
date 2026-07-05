# Site da Live + Painel Admin + Twitch API

Projeto completo para sua live com o estilo do seu banner/foto: dark tático, CS2, AWP, preto e laranja.

## O que vem pronto

- Site público com agenda, links, clipes, vídeos, ranking, status da live e eventos recentes.
- Painel admin em `/admin.html` para editar tudo sem mexer no código.
- API própria em Node.js para não expor `Client Secret` da Twitch no navegador.
- Status automático da Twitch: online/offline, título, categoria, viewers, início, últimos vídeos e clipes.
- Ranking automático por chat usando bot Twitch via `tmi.js`.
- EventSub para follows, subs, bits, pontos do canal e online/offline.
- Backup/exportação JSON pelo painel.
- Preparado para hospedagem em serviço que rode Node.js.

---

## Como rodar no PC

1. Instale Node.js 18 ou superior.
2. Abra a pasta do projeto no terminal.
3. Instale as dependências:

```bash
npm install
```

4. Copie o arquivo `.env.example` para `.env`:

```bash
cp .env.example .env
```

No Windows, pode copiar manualmente e renomear.

5. Edite o `.env`:

```env
PORT=3000
ADMIN_PASSWORD=sua-senha-forte
PUBLIC_BASE_URL=http://localhost:3000
TWITCH_CHANNEL=joaogualchi21
TWITCH_CLIENT_ID=
TWITCH_CLIENT_SECRET=
EVENTSUB_SECRET=um-segredo-grande-aqui
TWITCH_BOT_USERNAME=
TWITCH_BOT_OAUTH=
```

6. Rode o projeto:

```bash
npm run dev
```

7. Abra:

```txt
http://localhost:3000
http://localhost:3000/admin.html
```

---

## Como usar o painel admin

Entre em:

```txt
/admin.html
```

Use a senha do `ADMIN_PASSWORD`.

No painel você consegue editar:

- Nome do streamer
- Canal da Twitch
- Chave Pix
- Título principal
- Título manual da live
- Agenda
- Links
- Clipes
- Vídeos
- Ranking dos viewers
- Pontuação manual
- Conexão com Twitch
- EventSub

---

## Ranking dos viewers

A pontuação é calculada assim:

```txt
1 mensagem no chat = 1 ponto
1 clipe = 50 pontos
1 apoio = 35 pontos
bônus = pontos livres definidos por você
```

O ranking pode ser atualizado de 3 formas:

### 1. Pelo painel admin

Vá em **Ranking** e use os botões:

```txt
+ Chat
+ Clipe
+ Apoio
+100 bônus
```

### 2. Pelo bot de chat

Configure no `.env`:

```env
TWITCH_BOT_USERNAME=nome_do_bot_ou_seu_canal
TWITCH_BOT_OAUTH=oauth:token_aqui
```

O bot conta mensagens automaticamente.

Comandos especiais:

```txt
!clip
!clipado
!clipei
!clipa
```

Somam clipe + bônus.

```txt
!apoio
!fortaleceu
!forca
!tmj
```

Somam apoio + bônus.

### 3. Pelo EventSub

Quando configurado, o site registra automaticamente:

- Live online/offline
- Follows
- Subs
- Sub gifts
- Bits/cheers
- Resgates de pontos do canal

---

## Criando app na Twitch

1. Acesse o Twitch Developer Console.
2. Crie um app.
3. Em OAuth Redirect URLs, coloque:

```txt
https://SEU-DOMINIO/auth/twitch/callback
```

Localmente:

```txt
http://localhost:3000/auth/twitch/callback
```

4. Copie para o `.env`:

```env
TWITCH_CLIENT_ID=...
TWITCH_CLIENT_SECRET=...
```

5. No painel admin, vá em **Twitch/API**.
6. Clique em **Conectar minha Twitch**.
7. Depois clique em **Criar EventSub**.

---

## Hospedagem gratuita

Este projeto precisa de um host que rode **Node.js**. Site estático puro, como GitHub Pages, não serve para o modo automático completo porque não roda backend nem bot de chat 24h.

Boas opções para testar:

- Render
- Koyeb
- Railway
- Fly.io
- Glitch

Os planos gratuitos podem mudar com o tempo. O projeto inclui:

```txt
render.yaml
Dockerfile
Procfile
```

Assim ele fica fácil de subir em qualquer host que aceite Node.js ou Docker.

### Variáveis de ambiente na hospedagem

Configure no painel da hospedagem:

```env
ADMIN_PASSWORD=sua-senha-forte
PUBLIC_BASE_URL=https://seu-dominio
TWITCH_CHANNEL=joaogualchi21
TWITCH_CLIENT_ID=seu_client_id
TWITCH_CLIENT_SECRET=seu_client_secret
EVENTSUB_SECRET=um_segredo_grande
TWITCH_BOT_USERNAME=seu_bot_ou_canal
TWITCH_BOT_OAUTH=oauth:token_do_bot
IGNORE_CHAT_USERS=streamelements,nightbot,moobot,wizebot
DATA_PATH=./data/db.json
```

Depois de hospedar, atualize no Twitch Developer Console o redirect:

```txt
https://seu-dominio/auth/twitch/callback
```

---

## Importante sobre dados

Por padrão, o projeto salva dados em:

```txt
data/db.json
```

Em alguns hosts gratuitos, arquivos podem ser resetados quando você faz redeploy. Por isso o painel tem botão de **exportar backup JSON**.

Se quiser deixar profissional de verdade, o próximo passo seria trocar o arquivo JSON por um banco gratuito como Supabase, Neon ou MongoDB Atlas.

---

## Arquivos principais

```txt
server.js                 Backend, API, Twitch, EventSub e bot
public/index.html         Site público
public/admin.html         Painel admin
public/css/style.css      Visual do site e painel
public/js/app.js          JavaScript do site público
public/js/admin.js        JavaScript do painel admin
public/assets/            Banner, foto de perfil e favicon
data/db.json              Dados editáveis do site
.env.example              Modelo de configuração
```

---

## Segurança

Nunca coloque `TWITCH_CLIENT_SECRET`, token OAuth ou senha do admin dentro de HTML/JS público.

Neste projeto, esses dados ficam no `.env`, no backend Node.js.

Não suba seu `.env` para o GitHub.
