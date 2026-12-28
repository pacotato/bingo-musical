<img src="assets/icon.svg" width="64" height="64" alt="">

# Hitster Bingo 🪩🎵

Clon web móvil (PWA) del juego de mesa **Hitster Bingo**, diseñado para jugar con amigos cada uno desde su móvil sin instalar nada ni iniciar sesión.

## Características principales

- **Sin registro ni descargas:** Entra con un apodo único por sala, crea una sala y comparte el enlace directo por WhatsApp / Telegram.
- **Unión a mitad de partida:** Los amigos pueden sumarse incluso si la partida ya ha empezado.
- **Modos de dificultad (Hitster Bingo):**
  - **Modo Experto (Cara B):** Título, Artista/Grupo, Año exacto, Año ±3 y Década.
  - **Modo Fácil (Cara A):** Artista/Grupo, ¿Antes del 2000?, Año ±4, Año ±2 y Década.
- **5 packs temáticos combinables:** 🌍 Hits Internacionales, 🇪🇸 Éxitos en Español, 🎸 Rock & Himnos, 🎮 Videojuegos y 🎬 Cine & Series (más de 200 canciones con años originales verificados).
- **Audio integrado con control Mute/Unmute:** Clips de 30s servidos desde el propio backend, con opción de *Todos los móviles* o *Solo anfitrión (modo salón)* para evitar eco.
- **Ruedas táctiles para años y décadas:** Selectores tipo rodillo para elegir años dígito a dígito o décadas de 10 en 10 sin teclado.
- **Corrección tolerante + validación del Game Master:** Acepta pequeñas erratas, falta de tildes o artículos, y permite al Game Master aprobar/anular respuestas dudosas en la revelación.
- **Cartones 5×5 matemáticamente equilibrados:** Generados como cuadrados latinos aleatorios (cada fila y columna tiene exactamente 1 casilla de cada color). Victoria al completar la primera **fila o columna** (sin diagonales).

## Cómo ejecutarlo en local

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express + Socket.IO): `http://localhost:3001`

Para probarlo desde el móvil en la misma red Wi-Fi, abre `http://<TU_IP_LOCAL>:5173` (o compila con `npm run build` y ejecuta `npm start` en `http://<TU_IP_LOCAL>:3001`).

## Scripts

- `npm run dev` — Arranca backend + frontend en modo desarrollo.
- `npm run build` — Compila cliente y servidor listos para producción.
- `npm start` — Sirve la aplicación compilada en un único puerto (`PORT`, por defecto `3001`).
- `npm test` — Ejecuta los tests unitarios del motor de bingo y corrección tolerante.
