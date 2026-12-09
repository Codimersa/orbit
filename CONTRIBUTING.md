# Mantener el plugin

Para quien cambia o publica Orbit. El uso está en el [README](README.md).

- Cambios por PR, con revisión. Cada cambio se anota en [`CHANGELOG.md`](CHANGELOG.md) (primero bajo *Unreleased*).
- Cada cambio sube la versión en `plugins/orbit/.claude-plugin/plugin.json`, en `.claude-plugin/marketplace.json` y en `package.json` (las tres iguales).
- Valida antes de hacer merge: `claude plugin validate .` y `npm test` (pruebas del CLI, del hook de protección, del lanzador de Azure DevOps y de los programas que bajan la Wiki y suben las pantallas de diseño). Las pruebas no cubren el texto de las skills: un cambio ahí se prueba corriendo el comando en un repo de prueba.
- Al publicar una versión: mueve *Unreleased* a la versión nueva en el CHANGELOG, haz commit y crea el tag `orbit-v<versión>`.
- El grafo del código es opcional y usa Graphify (`uv tool install graphifyy`, cada dev en su máquina). Probado con Graphify 0.9.108: `take-task` y `create-epic` usan los comandos `update`, `extract --code-only`, `query`, `affected`, `explain` y `god-nodes`. Si alguno cambia en una versión nueva, hay que ajustar esas dos skills.
- `ub-mode` es una copia fija de [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (licencia MIT, en `skills/ub-mode/LICENSE`), con una sección "In Orbit" que la adapta al flujo (PR en vez de subir a `main`, `AB#` en los commits). Para actualizarla: copiar el texto nuevo debajo de esa sección, anotar el commit en el comentario del archivo y en el CHANGELOG. Sus herramientas (`crapper`, `dryer`, `mutator`) las clona cada dev en `~/.claude/orbit-tools/`.
- `references/DESIGN.md` sigue el [formato DESIGN.md](https://github.com/google-labs-code/design.md) (versión `alpha`). Si el formato cambia de versión, revisar el esqueleto con `npx @google/design.md lint`.
- Las skills dependen de los nombres de los agentes de BMAD (`bmad-agent-po`, `bmad-agent-pm`, …) y de Superpowers. Probado con BMAD 7.1.0. Si actualizan BMAD, prueben `create-epic` antes de publicar.
- El contenido del plugin (skills, plantillas) está en inglés; los agentes hablan con el usuario en su idioma.
