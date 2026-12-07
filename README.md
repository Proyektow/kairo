# Kairo — Local-First Focus & Study Timer PWA

PWA minimalista de enfoque y estudio **100% Local-First y offline**, diseñada sin suscripciones, sin cuentas obligatorias ni rastreadores.

## Características principales

- **Motor de tiempo anti-congelación (`Date.now()`)**: exactitud total aunque el móvil bloquee la pantalla o el navegador suspenda la pestaña en segundo plano.
- **3 Modos libres**: **Pomodoro** totalmente configurable, **Cuenta atrás** (`1 min – 12 h`) y **Flowtime** (cronómetro ascendente).
- **Descansos ilimitados sin romper la sesión**: pausa el foco, registra el tiempo de descanso aparte y retoma el bloque actual sin perder progreso.
- **Ritual de inicio opcional**: cuenta atrás breve con respiración guiada y frase motivadora personalizable.
- **Estudio Visual y 3 estilos de reloj**: **Flip Clock** 3D abatible, **Digital Minimal** y **Anillo de Progreso** SVG. Incluye **8 temas integrados** (*AMOLED Pitch Black*, *Bento Graphite*, *Vibrant Sunset*, *Neon Cyber*, *Matcha Calm*, *Nordic Snow*, *Lo-Fi Dusk*, *Ocean Deep*) + subida de fondos propios en `IndexedDB` con controles de **desenfoque (blur)** y **oscurecimiento (dimmer)**.
- **Audio ambiental offline (Web Audio API)**: generadores en vivo de *Ruido Marrón*, *Lluvia / Ruido Rosa* y campana armónica de aviso.
- **Modo Escritorio (`Wake Lock API`) y Modo Zen**: mantiene la pantalla activa y oculta menús tras inactividad durante la sesión.
- **Estadísticas y Propiedad de datos**: KPIs (hoy/semana/mes), ratio enfoque/descanso, racha, mapa de calor de 16 semanas, gráfico Donut por etiquetas y exportación/importación `.json` en 1 clic.
- **Multilingüe automático (`ES` / `EN`)** e instalable offline mediante `manifest.json` + `Service Worker`.

## Desarrollo local y pruebas

```bash
npm run dev    # Servidor estático local en http://127.0.0.1:4173
npm test       # Suite de pruebas unitarias (Node test runner)
```

## Despliegue estático (Cloudflare Pages / Vercel)

No requiere paso de compilación (*build step*):

- **Build command**: *(vacío)*
- **Output directory**: `.`
