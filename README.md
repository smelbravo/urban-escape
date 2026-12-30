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

## Estrutura / Project structure

- `src/main.js`: Three.js renderer, input and animation loop.
- `src/world.js`: city, buildings, vehicles and character model.
- `src/game.js`: driving, walking, collisions, robberies and pursuits.
- `src/ui.js`, `src/i18n.js`: HUD, local radar, responsive controls and translations.
- `src/config.js`: city dimensions and layout.
