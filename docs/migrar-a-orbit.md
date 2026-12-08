# Pasar a Orbit desde un nombre anterior

El plugin se llamó `ai-flow` hasta la versión 1.18.2 y `orbita` en las versiones 2.x. Desde la 3.0.0 se llama `orbit` y los comandos son `/orbit:…`.

Mientras haces el cambio nada se rompe: el plugin sigue leyendo los archivos con los nombres anteriores.

## Qué hacer, una vez

1. **Cada persona.** Actualiza el marketplace (`/plugin marketplace update codimersa`), instala el plugin con su nombre nuevo (`/plugin install orbit@codimersa`), quita el anterior si sigue en la lista de `/plugin` y reinicia Claude Code. Después corre `/orbit:setup`: renombra tu archivo de rol.
2. **El tech lead, una vez por repo.** `/orbit:setup lead` renombra los archivos del repo y deja los cambios para un PR:

   | Antes | Ahora |
   |---|---|
   | `.claude/orbita.json` o `.claude/ai-flow.json` | `.claude/orbit.json` |
   | `.github/workflows/orbita-checks.yml` o `ai-flow-checks.yml` | `.github/workflows/orbit-checks.yml` |
   | `orbita@codimersa` o `ai-flow@codimersa` en `.claude/settings.json` | `orbit@codimersa` |
   | Marketplace `Codimersa/ia-plugins` o `Codimersa/orbita` en `.claude/settings.json` | `Codimersa/orbit` |

3. **En GitHub.** Si la rama principal exige el check `orbita-checks` o `ai-flow-checks`, cámbialo por `orbit-checks` en la protección de la rama.

## Qué no cambia

- El marketplace sigue llamándose `codimersa`, y GitHub redirige los nombres anteriores del repo. Los marketplaces ya agregados siguen funcionando.
- Las historias que ya están en Boards conservan su etiqueta (`orbita` o `ai-flow`).
- El proceso del tablero, `Scrum-AIFlow`, conserva su nombre.
