# Orbit

*Organiza personas, agentes y herramientas alrededor de cada historia.*

Orbit es el plugin de Claude Code de Codimersa para entregar software con ayuda de IA: lleva una idea hasta historias en Azure Boards, y cada historia hasta un pull request en GitHub. Las decisiones siguen siendo de personas. Este repo es el marketplace que lo publica.

## Cómo funciona

| # | Quién | Qué pasa | Con qué |
|---|---|---|---|
| 1 | PO / PM | Guarda la idea en la Wiki, aunque esté a medias. | `/orbit:idea` |
| 2 | PO / PM | La convierte en PRD, diseño, arquitectura e historias, y aprueba cada etapa. | `/orbit:create-epic` |
| 3 | PO | Libera la historia: la pasa a **To-Do** y la asigna a un dev. | `/orbit:assign` o Boards |
| 4 | Dev | Confirma el worktree y aprueba el plan. Claude crea la rama y las Tasks, implementa con TDD y abre el PR. | `/orbit:take-task` |
| 5 | Otra persona | Revisa y aprueba el PR. | GitHub |
| 6 | Dev | Pasa lo ya mergeado a **Ready for testing** y avisa al PO. | `/orbit:sync` |
| 7 | PO | Prueba la historia y la pasa a **Done**. | Boards |

- Los documentos (contexto, ideas, épicas, mapa del código) viven en la Wiki del proyecto. El trabajo (épicas, historias, tasks) vive en Azure Boards.
- Un bug se salta los pasos 1 y 2: el PO lo reporta en Boards y sigue desde el paso 3.
- Si a una épica le faltó algo, el PO agrega las historias con `/orbit:add-story`, sin planear la épica otra vez.
- Cada historia lleva etiquetas que dicen qué toca: `ui` (cambia algo que la persona ve), `data` (cambia el esquema de datos) y `security` (toca una superficie sensible), además de `bmad; orbit`. Sirven para filtrar el tablero.
- En el paso 4, el dev puede tomar todas las historias liberadas de una épica con `/orbit:take-epic`: [Tomar una épica entera](#tomar-una-épica-entera).
- El recorrido entero, con cada decisión: [docs/flujo.md](docs/flujo.md).

## Instalar (una vez por persona)

Necesitas:

- [Claude Desktop](https://claude.com/download), que trae Claude Code en la pestaña **Code**. También sirve Claude Code en la terminal.
- Node 20 o más. Funciona en macOS, Windows y Linux.
- Solo si abres pull requests (dev o tech lead): `gh auth login` con tu cuenta de trabajo de GitHub. Para instalar no hace falta: este repo es público.

**La forma corta.** Abre un chat de **Code** en la carpeta del repo del proyecto y pega este prompt. Claude instala el plugin y te deja a un paso de `/orbit:setup`:

```text
Instala Orbit, el plugin de Claude Code de Codimersa, en esta computadora.
Dime en una línea el resultado de cada paso:

1. Revisa que haya Node 20 o más con `node --version`.
2. Agrega el marketplace con `claude plugin marketplace add Codimersa/orbit`.
   Si ya estaba, actualízalo con `claude plugin marketplace update codimersa`.
3. Instala el plugin con `claude plugin install orbit@codimersa`.
   Si ya estaba instalado, actualízalo con `claude plugin update orbit@codimersa`.
4. Confirma con `claude plugin list` que `orbit@codimersa` quedó instalado
   y habilitado, y dime la versión.

Reglas:
- Si un paso falla, muéstrame el mensaje y detente. No busques otra forma.
- Si falta iniciar sesión en algo, dame el comando exacto y espera a que
  yo lo corra. No inicies sesión por mí.
- No cambies archivos de este repo ni hagas commits.

Al terminar, recuérdame reiniciar Claude Code y escribir `/orbit:setup`.
```

Después reinicia Claude Code y escribe `/orbit:setup`. Te pregunta tu rol (PO/PM, dev o tech lead), revisa solo lo que ese rol necesita y te da el paso exacto para lo que falte.

**A mano**, si el prompt se detiene porque no encuentra el comando `claude`. En Claude Desktop:

1. En la pestaña **Code**, ve a **Plugins → Add → Add marketplace**, escribe `Codimersa/orbit` y dale **Sync**.
2. En el plugin `orbit` elige **Add to this computer**.
3. Abre un chat de Code en la carpeta del repo del proyecto y escribe `/plugin install orbit@codimersa`.
4. En ese chat corre `/orbit:setup`.

En la terminal son dos comandos, `/plugin marketplace add Codimersa/orbit` y `/plugin install orbit@codimersa`, y reiniciar Claude Code.

Conviene saber:

- Los comandos se escriben en un chat de **Code**, no en un chat normal.
- La primera vez que Orbit usa Azure DevOps abre el navegador: entra con tu cuenta **de trabajo** de Microsoft. Para que no lo pida en cada arranque, instala el [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) y corre una vez `az login --allow-no-subscriptions`. Esa sesión es también la que sube y baja las pantallas de diseño.
- El rol se pregunta una sola vez. Se cambia con `/orbit:setup po`, `dev` o `lead`.
- Si el tech lead ya preparó el repo, Claude Code te ofrece instalar el plugin al abrirlo.

## Comandos

| Comando | Para quién | Qué hace |
|---|---|---|
| `/orbit:setup [po\|dev\|lead]` | Todos | Revisa tu máquina según tu rol y dice qué falta. Con `lead`, además prepara el repo. |
| `/orbit:context [status\|write]` | Todos | Trae de la Wiki lo que el proyecto ya sabe: contexto, mapa del código, ideas y épicas. Con `write` ayuda a escribir la página de contexto. |
| `/orbit:idea [título o texto]` | PO / PM | Guarda una idea en la Wiki, o retoma una que quedó en borrador. No crea nada en Boards. |
| `/orbit:create-epic <idea>` | PO / PM | Idea → PRD → diseño → arquitectura → historias. Publica los documentos y las pantallas del diseño en la Wiki, y las historias en Boards, como borrador. Las pantallas son opcionales: antes del diseño pregunta si las quieres o si el diseño va solo en texto. |
| `/orbit:add-story <épica> <qué faltó>` | PO / PM | Agrega historias a una épica que ya existe. Lee sus documentos y sus historias, avisa lo que ya está cubierto y publica las nuevas como borrador bajo la épica. No repite el PRD, el diseño ni la arquitectura; si lo que faltó los cambia, lo dice y lo manda a `create-epic`. |
| `/orbit:assign <id> [persona]` | PO | Revisa la historia contra el contrato, la pasa a **To-Do** y la asigna. Solo funciona en la máquina del PO. |
| `/orbit:take-task <id>` | Dev | Toma una historia o un bug: plan, Tasks, rama, TDD y PR con `AB#<id>`. Trabaja cada historia en su propio worktree de git y pregunta siempre antes de crearlo, para que el checkout principal quede libre. Un bug empieza por un test que reproduce el fallo. |
| `/orbit:take-epic <id>` | Dev | Toma todas las historias liberadas de una épica: las ordena por sus dependencias, planea cada una, te muestra todos los planes para aprobarlos de una vez y las implementa una tras otra, con un PR por historia. |
| `/orbit:sync` | Dev | Pasa tus historias y bugs ya mergeados a **Ready for testing**, con un comentario para el PO. |
| `/orbit:ub-mode` | Dev | Los principios de ingeniería de Uncle Bob. `take-task` ya los aplica; este comando sirve para cualquier otro cambio. |
| `/orbit:check-docs` | Dev / tech lead | Revisa que `AGENTS.md`, `CLAUDE.md` y el README sigan describiendo el proyecto como es. Corrige solo lo que apruebes. |
| `/orbit:security-review <PR\|rama\|carpeta>` | Dev / tech lead | Revisa la seguridad de código que ya existe: un pull request, una rama o una carpeta. Solo lee. Con tu aprobación deja cada hallazgo en Boards, como borrador para el PO. |
| `/orbit:map [status\|módulo]` | Tech lead | Analiza el código y escribe en la Wiki qué hace el sistema hoy y qué falta. Si el repo tiene el job `orbit-map`, también revisa lo que ese job actualizó. |

Orbit no deja que el agente haga cinco cosas, y avisa con un mensaje que empieza por "orbit guard":

- Pasar una historia a **To-Do** o a **Done**. Eso es del PO.
- Pasar a **In Progress** una historia que el PO no ha aprobado (sigue en **New**) o que ya cerró.
- Escribir en Boards desde la terminal (la API REST o `az boards`) en vez de usar la conexión de Orbit, porque así se saltan las reglas de arriba.
- Escribir `Fixes AB#<id>` en un commit o un PR, porque el merge cerraría la historia. Se escribe solo `AB#<id>`.
- Abrir el PR sin que las pruebas hayan pasado, si el repo define `testCommand`.

## Tomar una épica entera

`/orbit:take-task` toma una historia. `/orbit:take-epic <id>` toma todas las que el PO ya liberó en una épica:

1. Lee la épica, deja fuera las historias en borrador y las de otras personas, y ordena el resto por sus dependencias.
2. Planea todas las historias y te muestra los planes juntos. Los apruebas de una vez, o historia por historia.
3. Implementa una tras otra sin volver a preguntar, cada una en su worktree, con su rama y su PR.

Conviene saber:

- **Sigue siendo un PR por historia.** Una persona revisa cada uno y el PO acepta historia por historia.
- **Una historia que depende de otra sin mergear sale de la rama de esa otra.** Su PR queda como borrador hasta que se mergea el de abajo, para que nadie lo mergee antes de tiempo. Después de ese merge, corre `/orbit:take-epic <id>` otra vez: actualiza el PR siguiente y lo marca listo para revisar.
- **Los PR se mergean en orden.** El reporte del final dice cuál va primero. Una historia que no depende de ninguna sale de la rama base y se puede mergear cuando sea.
- **Si una historia no puede seguir, no frena a las demás.** Queda apartada junto con las que dependen de ella, y el reporte dice qué necesita y de quién.
- **Un plan aprobado no se cambia solo.** Si al llegar a una historia el código muestra que hay que construirla de otra forma, Claude la aparta y te lo dice al final.
- **Las historias quedan asignadas a ti desde el inicio**, si lo aceptas, para que nadie más tome una mientras tanto. Pasan a **In Progress** una por una, cuando les toca.
- **Con Spec Kit los planes no se pueden hacer por adelantado.** Cada plan se aprueba cuando le toca a su historia, así que tienes que estar pendiente entre una y otra.
- **Es una corrida larga.** Una épica de ocho historias son ocho implementaciones seguidas, con su gasto de tokens. Antes de empezar puedes sacar historias o cortar la cola en cualquiera.
- **Para retomar una épica a medias, corre el mismo comando.** Lee lo que dejó en `.orbit/epics/` (no se commitea) y el tablero, y sigue donde quedó.

## Sumar un repo (tech lead)

1. En la terminal, `npx github:Codimersa/orbit adopt . --dry-run` muestra qué encontró en el repo y qué archivos agregaría. Sin `--dry-run` los agrega; no reemplaza los archivos que ya existen ni hace commit. Para un repo nuevo: `npx github:Codimersa/orbit new <nombre>`.
2. `/orbit:setup lead` lee el tablero y la Wiki y completa `.claude/orbit.json`.
3. `/orbit:map`, si el repo ya tiene código, escribe en la Wiki el mapa de lo que hace. Para que después se actualice solo con cada merge: [El mapa al día](#el-mapa-al-día).
4. `/orbit:context write` ayuda al PO a escribir la página de contexto.

Si el repo usa PostgreSQL, `adopt` y `/orbit:setup lead` lo detectan y suman las guías de Postgres de [neondatabase/postgres-skills](https://github.com/neondatabase/postgres-skills). El arquitecto las usa al diseñar los datos, y `take-task` al escribir migraciones y consultas.

La seguridad se decide en este mismo paso. `adopt` y `/orbit:setup lead` agregan el check `orbit-security` para los pull requests, que empieza solo avisando. Las guías de OWASP y la revisión profunda son opcionales y nunca se detectan solas: `/orbit:setup lead` pregunta por ellas, y en `adopt` se piden con `--security owasp` y `--security-review trailofbits`. En un repo que ya estaba sumado, basta correr `/orbit:setup lead` otra vez. Qué hace cada una y qué conviene saber antes de encenderla: [Seguridad](#seguridad).

El tablero y GitHub se configuran una vez por proyecto: [docs/azure-boards-github-setup.md](docs/azure-boards-github-setup.md).

## Seguridad

Orbit revisa la seguridad en cuatro momentos. Los dos primeros valen para cualquier repo; los otros dos se encienden por repo.

| Momento | Qué pasa | De qué depende |
|---|---|---|
| Antes de subir la rama | `take-task` busca claves, tokens y contraseñas en los commits de la rama, con `gitleaks` si está instalado, y no sube nada si encuentra uno. | De nada |
| En cada pull request | El check `orbit-security` busca secretos en los commits nuevos, dependencias con vulnerabilidades conocidas y código riesgoso en los archivos que cambian. | De que el repo tenga `.github/workflows/orbit-security.yml` |
| Al planear y al implementar | `create-epic` agrega requisitos de seguridad al PRD, y `take-task` consulta la guía y revisa la rama antes del pull request. | De `"security": "owasp"` en `.claude/orbit.json` |
| En las historias de alto riesgo | `take-task` suma una revisión profunda del cambio antes del pull request. | De `"securityReview": "trailofbits"` en `.claude/orbit.json` |

Además, todo pull request lleva una línea "Security" que dice qué se revisó y qué no.

**El check de CI** usa herramientas fijas (gitleaks, osv-scanner y Semgrep), no una revisión de IA: con la misma entrada dan el mismo resultado. Lo agregan `adopt` y `/orbit:setup lead`. Empieza solo avisando: muestra lo que encuentra y deja el check en verde, para no bloquear un repo por problemas viejos. Cuando el equipo esté listo, cambia `BLOCK` a `"true"` dentro del archivo y desde ahí un hallazgo hace fallar el check.

**Las guías de OWASP** vienen del [OWASP Secure Agent Playbook](https://github.com/OWASP/secure-agent-playbook) (licencia CC BY 4.0), fijadas a un commit ya leído. Solo se usan en épicas e historias que tocan algo sensible: datos que llegan de afuera, inicio de sesión, permisos, secretos, archivos, o datos personales o financieros. Se encienden con `/orbit:setup lead` o con `npx github:Codimersa/orbit adopt . --security owasp`. El plugin llega entero, no solo las tres skills que Orbit usa: trae otras que se activan solas al programar, una que busca secretos sin ocultar los valores y una que envía peticiones a una API en ejecución. Orbit no las usa y las bloquea en el `.claude/settings.json` del repo, para que el agente no las inicie por su cuenta. El bloqueo no alcanza a una persona que escribe a propósito el comando de la skill. El setup explica todo esto antes de encender las guías. El nivel de exigencia va en `asvsLevel`: 1, 2 o 3, y 2 por defecto.

**La revisión profunda** es la skill `differential-review` de [Trail of Bits](https://github.com/trailofbits/skills) (licencia CC BY-SA 4.0), fijada a un commit ya leído. Lee el historial de git para ver qué controles se quitaron, cuenta quién llama al código que cambió, busca cambios sin pruebas y describe qué podría hacer un atacante. `take-task` la suma solo en historias de alto riesgo: las que cambian el inicio de sesión, los permisos, dinero o pagos, criptografía o secretos, o las que quitan un control. Se enciende con `/orbit:setup lead` o con `npx github:Codimersa/orbit adopt . --security-review trailofbits`, y no depende de las guías de OWASP. Tres cosas a saber antes de encenderla:

- Pide permiso al empezar, y después corre comandos y escribe archivos sin preguntar mientras dura la revisión.
- Escribe su informe en un archivo. Orbit lo manda a `.orbit/security/`, que queda fuera de git.
- Sus ejemplos vienen de auditorías de contratos inteligentes. En otro tipo de sistema sirve el método, pero no todos sus patrones.

**`/orbit:security-review`** revisa código que ya existe: un pull request, una rama, un rango de commits o una carpeta. Usa las revisiones que el repo tenga encendidas; si no hay ninguna, hace una revisión propia y lo dice. Solo lee: no cambia código ni prueba un sistema en ejecución. Al final muestra los hallazgos y, con tu aprobación, crea un work item por cada causa en Boards, en borrador y con las etiquetas `orbit; security`, para que el PO decida.

Lo que Orbit no cubre: pruebas contra un sistema en ejecución, contenedores, infraestructura y monitoreo en producción.

## Qué queda en la Wiki

| Página | Qué es | Quién la escribe |
|---|---|---|
| `/Contexto` | Para quién es el sistema, glosario, restricciones y decisiones tomadas. | El PO, con `/orbit:context write` |
| `/Contrato-de-historias` | Lo que toda historia debe tener para que un dev la tome. | El tech lead, con `/orbit:setup lead` |
| `/Referencia` | El mapa del código: qué hace el sistema y qué falta. | El tech lead, con `/orbit:map`. Con el job `orbit-map`, además se actualiza sola en cada merge |
| `/Ideas` | Una página por idea, en borrador o lista. | El PO o PM, con `/orbit:idea` |
| `/Epicas` | El PRD, el diseño y la arquitectura aprobados de cada épica. Las pantallas del diseño (HTML), cuando la épica las tiene, van adjuntas a la página de diseño, con una captura de cada una. Si el PO eligió no hacerlas, la página lo dice. | `/orbit:create-epic` |

Las rutas se cambian en `wiki`, dentro de `.claude/orbit.json`. Las reglas de ingeniería no van en la Wiki: viven en cada repo.

## El mapa al día

El mapa del código (`/Referencia`) describe el commit que dice su primera página. Se actualiza de dos maneras:

- **A mano.** El tech lead corre `/orbit:map`, revisa el antes y el después, y aprueba. `/orbit:context` dice cuántos commits lleva de atraso.
- **Solo, con cada merge.** Si el repo tiene el job `orbit-map`, cada merge a la rama base que cambia código lo dispara. Un agente relee las áreas que tocó el merge y actualiza las páginas del mapa.

El job es opcional. `/orbit:setup lead` ofrece agregarlo cuando el repo ya tiene mapa. Necesita dos secretos en GitHub, en **Settings → Secrets and variables → Actions**:

| Secreto | Qué es |
|---|---|
| `ANTHROPIC_API_KEY` | Una clave de la API de Claude. También sirve `CLAUDE_CODE_OAUTH_TOKEN`, el token que da `claude setup-token`. |
| `ORBIT_ADO_PAT` | Un token personal de Azure DevOps con un solo permiso: **Wiki, Read & write**. Mejor de una cuenta del equipo que de una persona: el historial de la Wiki muestra a su dueño como autor de cada actualización. |

Mientras falte alguno, el job avisa y no hace nada.

Conviene saber:

- **Nadie aprueba la actualización antes de publicarla.** La primera página del mapa dice desde qué commit está sin revisar. La revisión es la siguiente vez que el tech lead corre `/orbit:map`; `/orbit:context` y `/orbit:map status` avisan que hay algo pendiente. La Wiki guarda todas las versiones anteriores.
- **Los cambios grandes no se publican solos.** Si el merge agrega o quita un área, o toca más de cuatro, el job lo deja para el tech lead y lo dice en su resumen. Tampoco hace el primer mapa.
- **El agente solo puede leer el repo y escribir las páginas del mapa.** No cambia código, no hace commits y no toca Boards.
- **Corre sobre código ya mergeado**, nunca sobre un pull request.
- **Gasta tokens en cada merge que cambia código.** El resumen del job dice cuánto. El código que lee va a la API de Anthropic, como en cualquier sesión de Claude Code.
- **El token de Azure DevOps vence.** Cuando pasa, el job falla y lo dice.
- **La copia local de la Wiki se trae una vez al día.** Para ver hoy un mapa que cambió hoy, corre `/orbit:context`.

## Actualizar

Son dos pasos, en este orden, y después reiniciar Claude Code:

```bash
claude plugin marketplace update codimersa
```

```bash
claude plugin update orbit@codimersa
```

El primero trae la lista de versiones y el segundo instala la nueva. Si corres solo el segundo, responde que ya tienes la última: compara contra la copia del marketplace que hay en tu computadora, no contra GitHub. En Claude Desktop, en **Plugins**, dale **Sync** al marketplace `codimersa` y luego actualiza el plugin `orbit`.

**Para que llegue sola.** Claude Code no busca versiones nuevas en un marketplace que no es de Anthropic, a menos que tenga la actualización automática encendida. `/orbit:setup lead` y `npx github:Codimersa/orbit adopt` la encienden para todo el equipo: dejan `"autoUpdate": true` en el marketplace `codimersa` del `.claude/settings.json` del repo. Con eso, Claude Code busca la versión nueva al empezar una sesión y la carga la próxima vez que lo abres.

- **Un repo que aún no la tiene:** el tech lead corre `/orbit:setup lead` una vez y sube el cambio.
- **Si el equipo prefiere decidir cuándo actualizar:** pon `"autoUpdate": false` en esa entrada, o fija el marketplace a una versión con `"ref": "orbit-v<versión>"`. Orbit no cambia ninguna de las dos.

Qué cambió en cada versión: [CHANGELOG.md](CHANGELOG.md). Si tenías instalada una versión anterior a la 3.0, cuando el plugin tenía otro nombre, sigue [docs/migrar-a-orbit.md](docs/migrar-a-orbit.md).

## Si algo falla

| Síntoma | Qué hacer |
|---|---|
| No aparece `/orbit:…` | Revisa en `/plugin` que el plugin esté instalado y habilitado, y reinicia. |
| No aparece la versión nueva, o dice que ya tienes la última | Refresca primero el marketplace y luego el plugin: mira [Actualizar](#actualizar). |
| El check `orbit-security` avisa de un hallazgo | El detalle está en el registro del paso que avisó. Para aceptar uno a propósito, usa el archivo de la herramienta y escribe la razón: `.gitleaksignore`, `osv-scanner.toml` o un comentario `nosemgrep` en la línea. |
| "Repository not found" en el repo del proyecto | `gh` está con otra cuenta. Cambia con `gh auth switch --user <cuenta de trabajo>`. |
| Azure DevOps no responde o pide permisos | Reinicia Claude Code y entra con tu cuenta de trabajo de Microsoft. |
| "El estado X no existe" al mover una historia | El tablero cambió. Corre `/orbit:setup` para detectar los estados otra vez. |
| Claude dice "orbit guard: …" y no hace el cambio | Es intencional: mira las cinco reglas en [Comandos](#comandos). El mensaje dice cuál aplica. |
| Boards rechaza pasar a To-Do o a Done | Es intencional: solo el grupo `Product Owners` puede. |
| `/orbit:assign` dice que es cosa del PO | Solo funciona donde el PO corrió `/orbit:setup po`. |
| El setup pide cosas que no son de tu rol | Tienes guardado otro rol. Cámbialo con `/orbit:setup po`, `dev` o `lead`. |
| La página de diseño dice "Sin pantallas" | No falta nada: el PO eligió el diseño solo en texto para esa épica. El dev construye con lo que dice cada historia y con `DESIGN.md`. |
| Las pantallas del diseño no llegaron a la Wiki, o el dev no las ve | Falta la sesión del Azure CLI en esa máquina. Corre `az login --allow-no-subscriptions` y repite el comando. |
| Un PR dice "Stacked on #n" y está como borrador | Es a propósito: su historia depende de la del PR #n. Mergea primero ese y corre `/orbit:take-epic <id>` otra vez. Mira [Tomar una épica entera](#tomar-una-épica-entera). |
| El job `orbit-map` falla, o avisa y no hace nada | Abre el resumen del job: dice si falta un secreto, si el token de Azure DevOps venció o si dejó el cambio para el tech lead. Mira [El mapa al día](#el-mapa-al-día). |
| Falla el check `orbit-checks` en el PR | Falta `AB#<id>` en el título o la descripción, o hay un `Fixes AB#`. |

## Más detalle

- [docs/flujo.md](docs/flujo.md): el flujo completo, en un diagrama.
- [docs/azure-boards-github-setup.md](docs/azure-boards-github-setup.md): configurar el tablero y GitHub (en inglés).
- [plugins/orbit/README.md](plugins/orbit/README.md): archivos de configuración, variables y opciones del CLI (en inglés).
- [CONTRIBUTING.md](CONTRIBUTING.md): cambiar y publicar el plugin.
