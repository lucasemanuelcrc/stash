# Stash

Um produto **Prumo**, um ecossistema para o dia a dia. Faz par com o [Wallet](https://wallet-phi-ivory.vercel.app).

**Uma segunda mente pessoal.** Guarde o que passar pela cabeça em uma frase; o Stash separa por assunto, entende datas e devolve na hora certa. Funciona no computador e no celular.

Não usa inteligência artificial: tudo é feito por regras, no próprio aparelho.

## O que ele faz

| Tela | Para que serve |
|---|---|
| **Hoje** | A semana, o que ficou esquecido, um aviso e no máximo uma pergunta por dia |
| **Mente** | Mapa vivo dos pensamentos, por área, com o que está ligado a cada um |
| **Cofre** | Fotos, documentos e arquivos .zip ou .rar (até 10 MB cada), em pastas, com aviso de validade e senha opcional |
| **Finanças** | Leitura do [Wallet](https://github.com/lucasemanuelcrc/wallet): quanto ainda dá para gastar, o que vem e o que já foi pago |
| **O que sei de você** | Tudo o que ele aprendeu, para corrigir ou apagar |

- **Barra única** (`Ctrl K`) para guardar e buscar, com ditado por voz onde o navegador permite.
- **Google Agenda** (se você conectar): mostra seus eventos e tarefas, e cria eventos a partir do que você escrever.
- **Perguntas na barra**: responde sobre datas, contas, compras e a moto com o que você já guardou.
- **Datas em português**: "amanhã", "segunda que vem", "15 de janeiro", intervalos.
- **Assuntos**: moto, carro, faculdade, trabalho, compras, contas, saúde, casa e viagem.
- **Previsão da troca de óleo** pelo ritmo das leituras de quilometragem.
- **Instalável** como aplicativo (PWA), recebendo textos, links e arquivos (como um comprovante) pelo "Compartilhar" do Android.

## Tecnologia

React 19 · Vite 8 · CSS puro · Supabase (autenticação, banco e arquivos) · Vercel

## Rodando no seu computador

Precisa do Node.js 22.12 ou mais novo.

```bash
git clone https://github.com/lucasemanuelcrc/stash.git
cd stash/app
npm install
cp .env.example .env.local
npm run dev
```

Sem preencher o `.env.local`, o app abre e guarda tudo só no navegador. Cofre, sincronização e Finanças precisam do Supabase.

### Com Supabase

1. Crie um projeto e rode, em ordem, os arquivos de [`supabase/migrations`](supabase/migrations).
2. Preencha no `.env.local`:

| Variável | O que é |
|---|---|
| `VITE_SUPABASE_URL` | Endereço do projeto |
| `VITE_SUPABASE_KEY` | Chave **publishable** (nunca a secret) |
| `VITE_TURNSTILE_SITE_KEY` | Só se o captcha estiver ligado |
| `VITE_WALLET_URL` | Endereço do Wallet, para o botão que o abre |

A tela de Finanças usa as tabelas do Wallet no mesmo projeto. Sem elas, o resto funciona normalmente.

## Testes

```bash
npm test
npm run build
```

## Privacidade e segurança

- A Google Agenda, se conectada, é lida: os eventos aparecem na tela e não são gravados no banco. O Stash só escreve nela quando você toca em **Criar na Google Agenda**, depois de autorizar no Google.
- Cada pessoa só enxerga os próprios registros e arquivos (Row Level Security).
- O Stash **apenas lê** os dados financeiros; nunca grava no Wallet.
- Os arquivos do Cofre ficam em um bucket privado e abrem por link temporário.
- A tranca do Cofre é pedida pela tela, e pode ser desligada em cada aparelho. Para o banco também exigir, o próximo passo é a verificação em duas etapas.

## Estrutura

```
app/                  aplicativo (React + Vite)
  src/                telas, regras e testes
  public/             manifesto e service worker
supabase/migrations/  tabelas, permissões e bucket
```

## Limites conhecidos

- Reconhece palavras previstas, então pode errar o assunto de uma frase.
- O Cofre depende de internet: os arquivos ficam só no Supabase.
- Não envia notificações: os avisos aparecem quando o app é aberto.

## Licença

Projeto pessoal, sem licença de reuso.
