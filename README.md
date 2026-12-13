# Radar

App web personal para revisar ofertas de trabajo de ingeniería de software. Se instala en el iPhone desde Safari y funciona sin servidor propio.

- **Este repo (público):** solo el código de la app. Se publica con GitHub Pages.
- **radar-datos (privado):** el recolector que revisa las fuentes dos veces al día, guarda las ofertas cifradas y avisa por ntfy.

Ningún dato personal vive aquí. Las ofertas, marcas, notas y el perfil están cifrados con AES-256-GCM en el repo privado, y la clave sale de una frase que solo tú conoces (PBKDF2-SHA256, 600.000 iteraciones). El navegador descifra en el propio celular.

## Qué hace

- Inicio con ofertas nuevas, las que más encajan y una gráfica de los últimos 14 días.
- Lista con búsqueda y filtros por nivel, modalidad, alcance del remoto, idioma, tecnologías, salario y encaje.
- Detalle con el porqué del puntaje, enlace a la oferta original y nota propia.
- Marcas: vista, guardada, aplicada y descartada. Se sincronizan entre dispositivos.
- Perfil editable: niveles, ubicación, salario mínimo, tecnologías con peso y umbral de avisos.
- Botón para lanzar una revisión al momento.

## Cómo entrar

1. Abre la página publicada en Safari.
2. Escribe la frase secreta (la misma del secreto `DATA_PASSPHRASE` de radar-datos).
3. Pega un token de GitHub de grano fino con acceso **solo** a `radar-datos`:
   - Contents: lectura y escritura.
   - Actions: lectura y escritura.
4. Para instalarla: Compartir → Agregar a inicio.

El token se guarda cifrado en el dispositivo y la clave queda en IndexedDB sin poder exportarse. "Cerrar sesión aquí" borra ambas.

## Seguridad

- Política de contenido estricta: solo scripts propios y conexiones a `api.github.com`.
- El texto de las ofertas siempre se muestra como texto, nunca como HTML.
- Los enlaces externos solo aceptan http y https.
- El service worker guarda solo los archivos de la app, nunca respuestas de GitHub.

## Desarrollo

No hay paso de compilación. Para probar en local:

```
python3 -m http.server 8080
```

Pruebas (Node 22):

```
npm test
```

## Créditos

Las ofertas vienen de Get on Board, Himalayas, Remotive, Jobicy, Remote OK y los tableros públicos de Greenhouse, Lever y Ashby. Cada oferta enlaza a su fuente original.
