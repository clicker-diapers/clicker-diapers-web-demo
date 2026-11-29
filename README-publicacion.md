# Clicker Diapers — demo web para GitHub Pages

Esta carpeta contiene solo la demo estática: no incluye el servidor Node ni la base SQLite local.

## Datos y límites

- Usa cuentas y datos ficticios.
- Los cambios se guardan en el almacenamiento local de cada navegador.
- El enlace podrá abrirse en otros dispositivos, pero los perfiles y mensajes de un dispositivo no aparecerán en los demás.
- No introduzcas nombres, correos, contraseñas, fotos ni datos reales.
- Para compartir cuentas y mensajes entre dispositivos hará falta alojar y proteger un backend; esta demo no lo hace.

## Publicar con GitHub Pages

1. Inicia sesión en GitHub y crea un repositorio público nuevo llamado `clicker-diapers-demo`.
2. Sube los cuatro elementos de esta carpeta a la raíz del repositorio: `index.html`, `client.js`, `demo-api.js` y `.nojekyll`.
3. En el repositorio, abre **Settings → Pages**.
4. En **Build and deployment**, elige **Deploy from a branch**; selecciona `main` y `/(root)`, y guarda.
5. GitHub mostrará el enlace público en esa misma pantalla. Normalmente tendrá la forma `https://TU-USUARIO.github.io/clicker-diapers-demo/`.

No subas la carpeta `data`, la base SQLite, `server.js`, secretos ni credenciales.
