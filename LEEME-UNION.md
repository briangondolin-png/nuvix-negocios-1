# Nuvix Negocio: Smart Hub + Menú QR en una sola app

Esta app junta **Calificación (Smart Hub)** y **Menú QR**. Están juntas, pero no fundidas: cada módulo vive en su propia carpeta y se carga por separado.

## Dónde está cada cosa

| Dirección | Qué abre |
| --- | --- |
| `/` | Inicio con las dos pestañas (es lo que se abre al instalar la app) |
| `/hub` | Editor del Smart Hub (reseñas, Wi-Fi, comentarios privados, QR) |
| `/n/{slug}` | Página pública del Smart Hub (igual que antes, tus QR y NFC siguen sirviendo) |
| `/menu` y `/menu/panel` | Presentación y panel del Menú QR (`/panel` también sigue funcionando) |
| `/mq/{slug}` | Menú público (igual que antes, con su propia instalación como app) |

## Carpetas

- `src/hub/`: todo el Smart Hub. Para pedir cambios en AI Studio: "solo toca la carpeta src/hub".
- `src/menu/`: todo el Menú QR. Para pedir cambios: "solo toca la carpeta src/menu".
- `src/launcher/`: la pantalla de inicio.
- `server/hubRoutes.ts` y `server/menuRoutes.ts`: el servidor de cada módulo. `server.ts` solo los junta.

## Cómo se conectan

En el Smart Hub, sección **Menú**, aparece "Usar mi Menú QR de Nuvix". Pegas el enlace corto del menú, por ejemplo `taqueria-el-guero`, y el botón "Ver menú" del Smart Hub abre `/mq/taqueria-el-guero`. Cada cambio del menú se ve al momento.

## Importante: dos Firebase

Cada módulo conserva **su propio Firebase**, para no perder los datos que ya tienes:
- Smart Hub: `firebase-applet-config.json` (proyecto sturdy-theme), reglas en `firestore.rules`.
- Menú QR: `firebase-menu-config.json` (proyecto forward-bulwark), reglas en `firestore-menu.rules`.

Por eso, por ahora, el dueño inicia sesión con Google por separado en cada pestaña. Unificar en un solo Firebase es un paso posterior, junto con el sistema de licencias.

## Correr y publicar

1. `npm install`
2. Desarrollo: `npm run dev`
3. Producción: `npm run build` y luego `npm start`
4. Variables: copia `.env.example` como `.env`. En `SUPERADMIN_EMAILS` pon tus dos correos separados por coma.

## Instalar como app

La app ya trae manifest (modo standalone), service worker e íconos. Al abrirla en Chrome o Edge aparece "Instalar app" (en el inicio hay un botón). En iPhone: Safari, Compartir, "Agregar a pantalla de inicio". Se abre en su propia ventana, sin barra del navegador.
