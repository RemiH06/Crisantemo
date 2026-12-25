# Publicar Crisantemo

Público en <https://crisantemo.remlam.dev> desde el 2026-12-24. Corre en Pixilate, en `127.0.0.1:8142`, y sale por Cloudflare Tunnel.

## Producción en Pixilate

Vive en `~/srv/crisantemo`, dentro del WSL. Su `.env` lleva `CRISANTEMO_PORT=8142`, `PRIVACY_RESPONSIBLE` y `PRIVACY_CONTACT`. El puerto nunca se abre a la red: a internet sale por el túnel de Cloudflare que ya usan los demás proyectos.

**La ruta.** Ya existe; para rehacerla, en el panel de Cloudflare: Zero Trust > Networks > Tunnels > el túnel de `mapo.remlam.dev` > Published application routes > agregar `crisantemo.remlam.dev`, tipo HTTP, destino `127.0.0.1:8142`. Sin Access y sin crear el registro DNS a mano.

**Actualizar**, desde `~/srv/crisantemo`:

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

**Despublicar:** borrar la ruta en Cloudflare, o `docker compose -f docker-compose.prod.yml down`, que apaga solo Crisantemo.

**Revertir:** `git checkout <versión anterior>` y el mismo `up -d --build`. No hay base de datos que migrar.

Al encenderse tarda hasta 4 minutos en atender. Si Pixilate se apaga, el sitio se cae.

## Qué cambia frente a desarrollo

```
navegador ──▶ web (Caddy: archivos estáticos) ──/api──▶ backend (FastAPI)
              127.0.0.1:9000                             red interna, sin internet
```

- La página y la API viven en el mismo dominio: no hace falta CORS.
- Desde fuera solo existen la página, `POST /api/v1/analyze` y `WS /api/v1/stream`. `/health`, `/docs` y `model-info` responden 404.
- Los contenedores corren sin root, sin privilegios y en solo lectura. El backend no tiene salida a internet y su `/tmp` vive en memoria: el audio nunca toca el disco.
- El backend no recibe `.env`, que también guarda los tokens del entrenamiento.
- Las fuentes se sirven desde el propio sitio. Cargar la página no le avisa a ningún tercero.

## Levantarla en esta máquina

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml down
```

Usa el puerto 9000, el mismo que el servidor de desarrollo: apaga ese antes.

Tras construir o reiniciar tarda hasta minuto y medio en estar lista: el backend hace un análisis de calentamiento (`warm_up` en `backend/app/main.py`) para que la primera persona no espere.

## Límites

En `backend/app/config.py`; se cambian con variables de entorno.

| Límite | Valor |
|---|---|
| Tomas por minuto e IP | 12 |
| Inicios de modo en vivo por minuto e IP | 10 |
| Sesiones en vivo a la vez | 8 en total, 3 por IP |
| Análisis a la vez | 2; los demás esperan hasta 15 s y luego reciben 503 |
| Archivo | 20 MB, 2 minutos, mono o estéreo |
| Sesión en vivo | 30 minutos; se cierra tras 30 s sin audio |

La cuenta vive en la memoria de un solo proceso. Con más de un worker habría que moverla a otro lado.

## Revisión de seguridad (2026-12-24)

| # | Hallazgo | Severidad | Estado |
|---|---|---|---|
| 1 | El backend recibía `.env` completo, con los tokens de Hugging Face y Mozilla | Alta | Corregido |
| 2 | Un análisis congelaba el servidor para todas las demás personas | Alta | Corregido: corre en hilos con tope (`test_limits.py`) |
| 3 | Modo en vivo sin límite de conexiones, tiempo ni velocidad | Alta | Corregido, con prueba |
| 4 | Un archivo chico con cientos de canales podía agotar la memoria | Alta | Corregido, con prueba, más tope de memoria del contenedor |
| 5 | Sin límite de peticiones | Alta | Corregido, con prueba |
| 6 | Cualquier sitio podía abrir el modo en vivo desde el navegador de alguien | Media | Corregido: revisa `Origin`, con prueba |
| 7 | uvicorn escribía la IP en los logs, incluso con el registro de accesos apagado | Media | Corregido: nivel `warning` |
| 8 | Los errores de audio mostraban la ruta del archivo temporal | Baja | Corregido, con prueba |
| 9 | Puertos de desarrollo abiertos a toda la red local | Media | Corregido: solo `127.0.0.1` |
| 10 | Dependencias sin fijar | Media | Corregido: `backend/requirements.lock` con hashes y `npm ci` |
| 11 | CVE-2026-92786 en lightgbm 4.7.0, sin parche | Baja aquí | Aceptado: exige cargar un modelo malicioso y calcular SHAP. El modelo es nuestro y el backend no usa SHAP |
| 12 | Vulnerabilidades en Vite 5 y esbuild | Baja aquí | Aceptado: solo afectan al servidor de desarrollo, que no se publica |

Revisado sin hallazgos: secretos en el código o el historial de git, inyección de HTML (lo único que escribe la persona es su nombre, y se escapa), ruta de archivos y peticiones a terceros.

## Prueba en Docker (2026-12-24, Aerilate con el CPU ocupado)

- Grabar y en vivo funcionan en Chrome con micrófono simulado, sin errores ni peticiones a terceros.
- Mismas cifras que fuera de Docker para el mismo audio.
- Sin root, sin privilegios, disco de solo lectura, sin salida a internet y sin tokens en el contenedor. Cero IP en los logs.
- Un análisis: 1 a 1.5 s. Seis personas a la vez: entre 1.4 y 5.8 s.
- Memoria: 335 MB el backend tras la carga, 18 MB la página.

## Prueba en Pixilate (2026-12-24, por túnel SSH)

- Grabar y en vivo funcionan en Chrome con micrófono simulado, sin errores ni peticiones a terceros.
- `/health`, `/docs`, `/openapi.json`, `model-info` y `/.env` responden 404.
- Un análisis: 0.2 a 1 s. Memoria: 571 MB el backend, 17 MB la página.
- Sin salida a internet, disco de solo lectura y cero IP en los logs.

## Prueba del sitio público (2026-12-24)

- Grabar y en vivo funcionan en Chrome a través de Cloudflare, sin errores ni peticiones a terceros.
- HTTP redirige a HTTPS y las rutas internas responden 404.
- El límite cuenta por la IP real de cada persona: tras 12 tomas responde 429, y otra IP sigue entrando. Mandar una IP falsa no lo evade.
- Cero IP en los logs.

## Antes de difundirla

- [x] Construir y probar las imágenes de Docker en local (2026-12-24, ver abajo).
- [x] Decidir dónde corre y cómo se entra: Pixilate, público y sin login.
- [x] Definir por dónde pasa el audio: Cloudflare Tunnel, que descifra el tráfico en sus servidores y técnicamente podría ver el audio en tránsito. Lo dicen el aviso y la ventana de permiso.
- [x] Agregar la ruta en Cloudflare y comprobar desde fuera.
- [ ] Confirmar responsable y domicilio del aviso. La ley pide identidad y domicilio (LFPDPPP, art. 15); hoy dice "RemLam" y la ciudad.
- [ ] Que alguien con formación legal revise el aviso y el consentimiento. El art. 8 pide consentimiento expreso y por escrito para datos sensibles, con firma o un "mecanismo de autenticación"; un botón podría no bastar.
- [ ] Comprobar desde un teléfono con datos móviles: grabar y en vivo.
- [ ] Para que aparezca en buscadores: quitar `X-Robots-Tag` de `frontend/Caddyfile` y cambiar `frontend/public/robots.txt`.

No hay respaldo que configurar: el servidor no guarda datos.

## Instalable como app

El sitio se puede instalar (`frontend/public/manifest.webmanifest`). Es opcional y solo se ofrece en Ajustes, con un aviso: el ícono puede exponer a quien practica a escondidas. No hay service worker a propósito: sin servidor no hay análisis, y una copia guardada podría dejar a alguien en una versión vieja. Los íconos son `frontend/public/logo.svg` sobre el celeste de la portada; si cambia el logo, hay que volver a exportarlos.

## Actualizar dependencias del backend

```bash
uv pip compile backend/requirements.txt shared/pyproject.toml --python-version 3.11 \
  --python-platform x86_64-manylinux_2_28 --generate-hashes --no-annotate --no-header \
  --upgrade -o backend/requirements.lock
uvx pip-audit -r backend/requirements.lock --require-hashes --disable-pip
```

`scikit-learn` y `lightgbm` deben coincidir con las versiones con las que se entrenó el modelo.
