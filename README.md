# Fuga Urbana / Urban Escape

## Português

Jogo arcade 3D de condução e fuga policial, feito com Three.js e Vite. Explora uma cidade 16 × 16, assalta alvos, sai do carro e rouba veículos estacionados.

### Executar localmente

```sh
npm install
npm run dev
```

### Controlos

- **W/S** ou setas: acelerar/travar; a pé, andar para a frente/trás.
- **A/D** ou setas: virar o carro ou orientar o personagem.
- **E**: sair/entrar; a pé, roubar um carro estacionado.
- **Shift**: correr a pé; **Espaço**: nitro; **C**: alternar câmara; **M**: som.
- Em telemóveis, roda o dispositivo para horizontal e usa os controlos tácteis.
- Escolhe **PT** ou **EN** no menu.

### GitHub Pages

O site é publicado automaticamente ao enviar alterações para `main`:

`https://smelbravo.github.io/urban-escape/`

### Classificação online

1. Cria um projeto Supabase e executa `supabase/schema.sql` no SQL Editor.
2. Para testar localmente, copia `.env.example` para `.env` e preenche o URL do projeto e a chave pública `publishable` (ou a chave `anon` antiga).
3. No GitHub, adiciona `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` em **Settings → Secrets and variables → Actions → Variables** para o Pages usar a mesma base de dados. Se só tiveres a chave `anon` antiga, usa `VITE_SUPABASE_ANON_KEY`.

Só uses a chave pública `anon`/`publishable` no site. Nunca coloques a chave `service_role` no cliente ou no repositório. A tabela bloqueia escrita direta e só aceita resultados através de uma função SQL que verifica os limites do nickname, dinheiro e tempo. As pontuações continuam a ser submetidas pelo browser e não são uma prova anti-batota da partida.

### Instalar como aplicação

Abre o site em HTTPS num browser compatível e escolhe **Instalar aplicação** ou **Adicionar ao ecrã principal**. O jogo abre em modo standalone e recomenda orientação horizontal.

## English

An arcade 3D driving and police-escape game built with Three.js and Vite. Explore a 16 × 16 city, hit targets, leave your car and steal parked vehicles.

### Run locally

```sh
npm install
npm run dev
```

### Controls

- **W/S** or arrow keys: accelerate/brake; on foot, walk forward/backward.
- **A/D** or arrow keys: steer the car or turn the character.
- **E**: enter/exit; on foot, steal a parked car.
- **Shift**: sprint; **Space**: nitro; **C**: switch camera; **M**: sound.
- On phones, rotate to landscape and use the touch controls.
- Choose **PT** or **EN** from the menu.

### Online leaderboard

1. Create a Supabase project, link the Supabase CLI to it, then run `npx supabase db push` from the project root to apply the versioned migration. Alternatively, run `supabase/schema.sql` in its SQL Editor.
2. For local development, copy `.env.example` to `.env` and set the project URL and public `publishable` key (or the legacy `anon` key).
3. In GitHub, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Settings → Secrets and variables → Actions → Variables** so Pages can use the same database. If you only have the legacy `anon` key, use `VITE_SUPABASE_ANON_KEY`.

Only use the public `anon`/`publishable` key in the site. Never put the `service_role` key in client code or the repository. The table blocks direct writes and only accepts runs through a SQL function that validates nickname, cash and time bounds. Scores are still submitted by the browser and are not anti-cheat proof of a game run.

### Install as an app

Open the HTTPS site in a supported browser and choose **Install app** or **Add to Home Screen**. It launches standalone and prefers landscape orientation.

## Estrutura / Project structure

- `src/main.js`: Three.js renderer, input and animation loop.
- `src/world.js`: city, buildings, vehicles and character model.
- `src/game.js`: driving, walking, collisions, robberies and pursuits.
- `src/ui.js`, `src/i18n.js`: HUD, local radar, responsive controls and translations.
- `src/leaderboard.js`, `supabase/schema.sql`: online high scores and database policies.
- `public/`: install manifest, service worker and Fuga Urbana app icons.
- `src/leaderboard.js`, `supabase/schema.sql`: online high scores and database policies.
- `public/`: install manifest, service worker and Fuga Urbana app icons.
- `src/config.js`: city dimensions and layout.
