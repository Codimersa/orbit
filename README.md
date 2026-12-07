# Plugins de Claude Code de Codimersa

Marketplace interno con el plugin **`ai-flow`**: el flujo de entrega asistido por IA.

- **El PO o PM** guarda ideas en la Wiki, las convierte en historias de Azure Boards con BMAD y las libera a los devs.
- **El dev** implementa cada historia con TDD (Superpowers o Spec Kit) y abre el PR en GitHub.
- **El tech lead** prepara el repo y mantiene en la Wiki el mapa de lo que el sistema ya hace.
- **El PO** prueba y cierra.

La Wiki del proyecto guarda los documentos (contexto, mapa del código, ideas, épicas); Azure Boards guarda el trabajo (épicas, historias, tasks).

## Inicio rápido

**Todos, una vez** (unos cinco minutos), en la app **Claude Desktop**:

1. Abre Claude Desktop y entra a la pestaña **Code**.
2. Ve a **Plugins → Add → Add marketplace** y escribe el repo de GitHub del marketplace: `Codimersa/ia-plugins`.
3. Dale **Sync** al marketplace.
4. Cuando termine, en el plugin `ai-flow` elige **Add to this computer**.
5. Abre un chat de Code en la carpeta del repo del proyecto y escribe:

   ```
   /plugin install ai-flow@codimersa
   ```

6. En ese mismo chat corre `/ai-flow:setup`. Te pregunta tu rol y te dice qué te falta.

Los comandos se escriben siempre **dentro de un chat de Code** en Claude Desktop, no en un chat normal. Los detalles están en [Instalación](#instalación-una-vez-por-persona).

**Qué puedes hacer**

| | PO / PM | Dev |
|---|---|---|
| Para empezar | `/ai-flow:context`: trae lo que el proyecto ya sabe (contexto, mapa del código, ideas y épicas). | `/ai-flow:take-task <id>`: lee la historia, te propone el plan y espera tu aprobación. |
| El trabajo | `/ai-flow:idea Quiero que…`: guarda tu idea en la Wiki, aunque esté a medias. Se retoma con `/ai-flow:idea <título>`. | Apruebas el plan y crea las Tasks y la rama, implementa con TDD y abre el PR con `AB#<id>`. |
| | `/ai-flow:create-epic <título de la idea>`: la convierte en PRD, diseño, arquitectura e historias; apruebas cada etapa. Las historias quedan en Boards como borrador. | Una persona revisa y aprueba el PR en GitHub. |
| Entregar | `/ai-flow:assign <id> <persona>`: pasa la historia a **To-Do** y se la asigna a un dev. | `/ai-flow:sync`: pasa tus historias ya mergeadas a **Ready for testing** y avisa al PO. |
| Cerrar | En Boards: cuando vuelve en **Ready for testing**, la pruebas y la pasas a **Done**. | `/ai-flow:check-docs`: revisa que `AGENTS.md`, `CLAUDE.md` y el README sigan describiendo el proyecto como es. |

**Si eres tech lead y vas a sumar un repo**

| Paso | Comando | Qué pasa |
|---|---|---|
| 1 | `npx github:Codimersa/ia-plugins adopt .` (o `new <nombre>`) | Agrega los archivos del flujo al repo. Se corre en la terminal. |
| 2 | `/ai-flow:setup lead` | Lee el tablero y la Wiki y completa la configuración del equipo. |
| 3 | `/ai-flow:map` | Si el repo ya tiene código: lo analiza y escribe en la Wiki qué hace el sistema y qué no. |
| 4 | `/ai-flow:context write` | Ayuda al PO a escribir la página de contexto del proyecto. |

## Instalación (una vez por persona)

Son dos pasos: instalar el plugin, que es igual para todos, y decirle tu rol, que cambia lo que revisa y lo que te pide.

### 1. Instalar el plugin

Necesitas:

- La app [Claude Desktop](https://claude.com/download), que trae Claude Code en la pestaña **Code**. También sirve Claude Code en la terminal.
- Node 20 o más. Funciona en macOS, Windows y Linux.
- Una cuenta de GitHub con acceso de lectura a este repo y `gh auth login` hecho con ella. El repo es privado: sin eso el primer comando responde "Repository not found".

En la app **Claude Desktop**:

1. Entra a la pestaña **Code**.
2. Ve a **Plugins → Add → Add marketplace** y escribe `Codimersa/ia-plugins` (el repo de GitHub del marketplace).
3. Dale **Sync**. Si responde "Repository not found", tu cuenta de GitHub no tiene acceso al repo o `gh` está con otra cuenta.
4. Después del sync, en el plugin `ai-flow` elige **Add to this computer**.
5. Abre un chat de Code y escribe:

   ```
   /plugin install ai-flow@codimersa
   ```

Si usas Claude Code en la terminal, es lo mismo con dos comandos: `/plugin marketplace add Codimersa/ia-plugins` y `/plugin install ai-flow@codimersa`; después reinicia Claude Code.

Si el repo en el que trabajas ya fue preparado por el tech lead, Claude Code te ofrece instalar todo al abrirlo.

**Inicio de sesión de Microsoft.** El plugin trae la conexión con Azure DevOps (organización `codimersa`). La primera vez que se usa abre el navegador: entra con tu cuenta **de trabajo**.

Para que no lo pida en cada arranque, instala el [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) y corre una vez `az login --allow-no-subscriptions` con tu cuenta de trabajo (con `az login` a secas la sesión no se guarda, porque nuestras cuentas no tienen suscripciones de Azure). Si el plugin encuentra esa sesión, la usa y no abre el navegador. Esa misma sesión es la que permite a `/ai-flow:context` guardar la copia local de la Wiki. En un Linux sin pantalla (SSH, contenedor) es la única opción. Para elegir tú la forma de entrar, define `AI_FLOW_ADO_AUTH` (`interactive`, `azcli`, `env`, `envvar` o `pat`) antes de abrir Claude Code.

### 2. Decir tu rol

Abre un chat de Code en la carpeta del repo del proyecto y corre:

```
/ai-flow:setup
```

Te pregunta si eres **PO/PM**, **dev** o **tech lead**, revisa solo lo que ese rol necesita en tu máquina y, por cada cosa que falte, te da el paso exacto. Nunca inicia sesión por ti, y solo instala una cosa: BMAD para el PO, con su "sí". También puedes decirlo directo: `/ai-flow:setup po`, `/ai-flow:setup dev` o `/ai-flow:setup lead`.

| | PO / PM | Dev |
|---|---|---|
| Comando | `/ai-flow:setup po` | `/ai-flow:setup dev` |
| Qué revisa | La conexión con Azure Boards, BMAD, y el proyecto y la carpeta de ideas de la Wiki | La conexión con Azure Boards, `gh`, tu permiso de escritura en el repo, tu correo de git, Superpowers o Spec Kit, el comando de pruebas, las reglas del equipo y el grafo del código (opcional) |
| Qué no te pide | `gh`, git, herramientas de desarrollo, pruebas | BMAD |
| Cómo te lo dice | Una lista corta, sin palabras técnicas | Una tabla con el estado de cada cosa |
| Qué cambia | Nada del repo | Nada del equipo; solo tu preferencia personal de herramienta |
| Tus comandos | `context`, `idea`, `create-epic`, `assign` | `take-task`, `sync`, `check-docs` |

**Si eres PO o PM**

- Lo único que tienes que tener a mano es tu cuenta de trabajo de Microsoft. Si te falta BMAD (la herramienta con la que se escriben el PRD y las historias), el setup te lo instala: te dice qué va a instalar, espera tu "sí" y lo hace. Después te pide reiniciar Claude Code y volver a correr `/ai-flow:setup`.
- El setup te muestra el proyecto del tablero y dónde se escriben las ideas, y termina con lo que es tuyo: `/ai-flow:context`, `/ai-flow:idea`, `/ai-flow:create-epic` y `/ai-flow:assign`.
- `/ai-flow:assign` (pasar una historia a **To-Do** y asignarla sin abrir Boards) solo funciona en una máquina configurada con el rol PO. En cualquier otra el plugin lo bloquea. Pasar a **Done** se hace siempre en Boards.

**Si eres dev**

- `gh` debe estar con tu cuenta de trabajo. Si tienes dos cuentas, el setup lo detecta por el permiso sobre el repo y te da el comando para cambiar: `gh auth switch --user <cuenta de trabajo>`.
- Tu correo de git en el repo debe ser el de trabajo: `git config user.email <correo de trabajo>`.
- La herramienta de desarrollo es la del equipo (Superpowers o Spec Kit). Para usar otra solo tú: `/ai-flow:setup dev spec-kit` o `/ai-flow:setup dev superpowers`.
- Termina con lo tuyo: `/ai-flow:take-task <id>`, `/ai-flow:sync` y `/ai-flow:check-docs`, y con lo que el plugin no deja hacer al agente: pasar una historia a To-Do o a Done, y escribir `Fixes AB#`.

**Si eres tech lead**, `/ai-flow:setup lead` hace además la preparación del repo, una vez: crea `.claude/ai-flow.json`, prepara BMAD, el check de GitHub, el contrato de historias y la plantilla de reglas. Si un PO o un dev corre el setup en un repo sin preparar, revisa su máquina y le avisa que falta este paso.

El rol se guarda por persona en `~/.claude/ai-flow.user.json`, fuera de los repos, así que se pregunta una sola vez. Se cambia volviendo a correr el setup con otro rol. Salvo `assign`, el rol no bloquea ningún comando: un dev que también escribe épicas puede usar `create-epic` sin cambiar nada.

## Preparar un repo desde la terminal

El CLI `codimersa-ia` prepara un repo sin abrir Claude Code. No hay que instalarlo: se ejecuta con `npx` (necesita Node 20 o más y acceso a este repo).

**Repo nuevo**, con los archivos del flujo y el primer commit:

```
npx github:Codimersa/ia-plugins new servicio-pagos
```

Con `--github` crea además el repo privado en la organización y lo sube.

**Repo que ya existe.** Lo analiza y le agrega el flujo:

```
npx github:Codimersa/ia-plugins adopt . --dry-run
```

Muestra qué encontró (lenguaje, framework, comandos de pruebas, lint y build, migraciones, CI, ADRs) y qué archivos escribiría. Sin `--dry-run` los escribe y deja las reglas de ingeniería con esos datos ya puestos; lo demás queda como `TODO` para el equipo. Nunca reemplaza un archivo que ya existe ni hace commit: los cambios quedan para que los revises.

En los dos casos, el último paso es abrir el repo en Claude Code y correr `/ai-flow:setup`, que lee el tablero de Azure y completa el proyecto, los estados y la Wiki. El CLI no puede leer Azure.

En un repo que ya tiene código, corre después `/ai-flow:map`: analiza el código y deja en la Wiki el mapa de lo que el sistema ya hace y lo que no. Ese análisis necesita leer y entender el código, por eso lo hace Claude Code y no el CLI.

Opciones: `npx github:Codimersa/ia-plugins help`.

## Todos los comandos

**Todos**

| Comando | Qué hace |
|---|---|
| `/ai-flow:setup [po\|dev\|lead]` | Pregunta tu rol y revisa solo lo que ese rol necesita en tu máquina. Ver [Decir tu rol](#2-decir-tu-rol). |
| `/ai-flow:context [status\|write]` | Trae el contexto del proyecto desde la Wiki a una copia local de solo lectura (`.ai-flow/wiki/`): la página de contexto, el mapa del código, las ideas y los documentos de las épicas. Dice qué cambió desde la última vez y cuántos commits de atraso tiene el mapa. `status` solo compara; `write` ayuda a escribir la página de contexto. La copia necesita la sesión del Azure CLI; sin ella lee la Wiki directamente. La Wiki manda: nada se sincroniza de vuelta. |

**PO / PM**

| Comando | Qué hace |
|---|---|
| `/ai-flow:idea [título o texto]` | Guarda una idea en la Wiki aunque no esté terminada: lo que se sabe y una lista de lo que falta definir. La contrasta con el contexto y con el mapa del código, y te dice si algo de eso ya existe. Después la retomas, tú u otra persona; cuando no queda nada pendiente pasa a lista. No crea nada en Boards. |
| `/ai-flow:create-epic <idea o página de la Wiki>` | Idea → PRD → diseño → arquitectura → historias, con tu aprobación en cada etapa. Parte del contexto y del mapa del código, y avisa si la idea sigue en borrador. Publica los documentos en la Wiki y las historias en Boards como borrador. |
| `/ai-flow:assign <id> [persona]` | Libera una historia a los devs sin abrir Boards: la revisa contra el contrato, la pasa a **To-Do** y se la asigna a una persona, con tu "sí". Solo funciona en la máquina de quien configuró el rol PO; en cualquier otra el plugin lo bloquea. |
| *(en Boards)* | También puedes pasar la historia a **To-Do** ahí. Al final la pruebas y la pasas a **Done**, y eso solo se hace en Boards. |

**Dev**

| Comando | Qué hace |
|---|---|
| `/ai-flow:take-task <id>` | Toma la historia, crea el plan (lo apruebas), las Tasks y la rama, implementa con TDD y abre el PR con `AB#<id>`. Crea una Task por criterio de aceptación. Se detiene si la historia está asignada a otra persona. |
| `/ai-flow:take-task <id de un Bug>` | Igual que una historia, pero empieza por un test que reproduce el fallo. El Bug debe tener pasos para reproducir, resultado esperado y resultado actual. |
| `/ai-flow:sync` | Después de un merge: busca tus historias y bugs en progreso cuyo PR ya está mergeado y los pasa todos a **Ready for testing**, con un comentario para el PO. |
| `/ai-flow:check-docs` | Diagnostica si `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` y el README siguen describiendo el proyecto como es hoy (comandos, rutas, versiones, estructura) y si no se contradicen entre sí. Muestra cada fallo con su evidencia y corrige solo lo que apruebes. Sirve en cualquier repo. |
| `/ai-flow:setup dev spec-kit` o `dev superpowers` | Cambia la herramienta de desarrollo solo para ti. |

**Tech lead**

| Comando | Qué hace |
|---|---|
| `/ai-flow:setup lead` | Prepara el repo, una vez: crea `.claude/ai-flow.json`, BMAD, el check de GitHub, el contrato de historias y la plantilla de reglas. Dice qué falta. Con `/ai-flow:setup spec-kit` cambia la herramienta del equipo. |
| `/ai-flow:map [status\|módulo]` | Analiza el código y escribe en la Wiki la **referencia del sistema** (`/Referencia`): qué hace hoy, por capacidad y estado; cómo está construido; datos e integraciones; y qué está a medias o no existe, cada cosa con su evidencia en el código. Se corre al adoptar un repo y después de cada épica; las siguientes veces solo actualiza lo que cambió. |
| `/ai-flow:check-docs` | El mismo diagnóstico de documentos que usa el dev. |

## Qué queda en la Wiki

| Ruta | Qué es | Quién lo escribe |
|---|---|---|
| `/Contexto` | Lo que no cambia de una épica a otra: para quién es el sistema, glosario, restricciones, decisiones tomadas, fuera de alcance. | El PO, con `/ai-flow:context write` |
| `/Contrato-de-historias` | Lo que toda historia debe tener para que un dev la tome. Es uno solo para todos los repos del proyecto. | El tech lead lo publica una vez con `/ai-flow:setup lead`; después el equipo lo cambia en la Wiki |
| `/Referencia` | El mapa del código: capacidades, arquitectura, datos e integraciones, pendientes y vacíos. Guarda el commit del que salió. | El tech lead, con `/ai-flow:map` |
| `/Ideas` | Una página por idea, en estado **borrador** o **lista**. | El PO o PM, con `/ai-flow:idea` |
| `/Epicas` | Los documentos aprobados de cada épica: PRD, diseño, arquitectura. | `/ai-flow:create-epic` |

Las rutas se cambian en `wiki` dentro de `.claude/ai-flow.json`. Las historias no viven aquí: viven en Boards.

**El contrato de historias** se lee de la Wiki. Si la Wiki no tiene esa página, se usa la copia del repo (`docs/flow/story-contract.md`), y si tampoco existe, el contrato por defecto del plugin. **Las reglas de ingeniería** siguen en cada repo de código: describen ese código y cambian con él.

## El flujo

```mermaid
flowchart TD
    subgraph LEAD["Tech lead"]
        S["/ai-flow:setup lead<br/>prepara el repo"]
        MAP["/ai-flow:map<br/>Wiki: /Referencia"]
    end

    subgraph PO["PO / PM"]
        CTX["/ai-flow:context<br/>contexto, mapa, ideas, épicas"]
        A["/ai-flow:idea<br/>Wiki: /Ideas (borrador)"]
        A2{"¿Queda algo<br/>por definir?"}
        B["/ai-flow:create-epic<br/>BMAD: PRD, diseño, arquitectura, historias"]
        C{"¿Aprueba<br/>cada etapa?"}
        D["Documentos en Wiki: /Epicas<br/>Historias en Boards: Draft"]
        BUG["Reporta un Bug en Boards<br/>pasos, esperado, actual"]
        E{"¿Historia o bug<br/>listo?"}
        AS["/ai-flow:assign o Boards<br/>To-Do + persona asignada"]
        N{"¿Pasa la prueba?"}
        O(["Done (en Boards)"])
    end

    subgraph DEV["Dev"]
        F["/ai-flow:take-task id<br/>Plan"]
        R["Bug: test que<br/>reproduce el fallo"]
        G{"¿Aprueba<br/>el plan?"}
        H["Tasks + rama feature/ o fix/<br/>Boards: In Progress"]
        I["TDD: test que falla, código, commit AB#id"]
        J["Pull request con AB#id<br/>Checks + revisión humana"]
        K{"¿Aprobado?"}
        L["Merge a main"]
        M["/ai-flow:sync<br/>Boards: Ready for testing"]
        X["Blocked<br/>con comentario"]
    end

    S --> MAP
    MAP -. "lo leen" .-> CTX
    CTX --> A --> A2
    A2 -- "Sí: se retoma después" --> A
    A2 -- "No: idea lista" --> B --> C
    C -- "No, corregir" --> B
    C -- "Sí" --> D --> E
    BUG --> E
    E -- "No, corregir en Boards" --> E
    E -- "Sí" --> AS --> F
    F -- "Historia" --> G
    F -- "Bug" --> R --> G
    G -- "No" --> F
    G -- "Sí" --> H --> I --> J --> K
    I -. "algo externo lo frena" .-> X
    X -. "se resuelve" .-> I
    K -- "Cambios" --> I
    K -- "Sí" --> L --> M --> N
    N -- "No: vuelve a In Progress" --> I
    N -- "Sí" --> O
    L -. "después de cada épica" .-> MAP
```

Los rombos son decisiones de una persona: nada avanza sin ellas. Solo el PO pasa una historia o un bug a **To-Do** (en Boards o con `/ai-flow:assign`) y a **Done** (en Boards). Un bug no pasa por BMAD: el PO lo reporta en Boards y sigue el mismo camino desde To-Do.

El flujo completo y la configuración del tablero: [`docs/azure-boards-github-setup.md`](docs/azure-boards-github-setup.md).

## Actualizar

En Claude Desktop: **Plugins**, y en el marketplace `codimersa` dale **Sync**. O dentro de un chat de Code:

```
/plugin marketplace update codimersa
```

Luego reinicia Claude Code. Para ver la versión instalada: `/plugin`.

## Si algo falla

| Síntoma | Qué hacer |
|---|---|
| Las herramientas de Azure DevOps no responden o piden permisos | Reinicia Claude Code e inicia sesión con tu cuenta de trabajo. Las cuentas personales de Microsoft pueden fallar. |
| "El estado X no existe" al mover una historia | El tablero no tiene los estados del flujo o cambiaron de nombre. Corre `/ai-flow:setup` para volver a detectarlos. |
| Boards rechaza pasar a To-Do o Done | Es intencional: solo el grupo `Product Owners` puede. |
| Claude dice "ai-flow guard: …" y no hace el cambio | Es intencional: el plugin no deja que el agente pase una historia a To-Do o Done, ni que escriba `Fixes AB#`. El PO la pasa a To-Do en Boards o con `/ai-flow:assign` en su máquina, y a Done solo en Boards. |
| `/ai-flow:assign` dice que no hay rol guardado, o que es cosa del PO | Ese comando solo funciona donde el PO corrió `/ai-flow:setup po`. Si eres el PO, córrelo una vez y repite. |
| El setup te pide cosas que no son de tu rol | Tienes guardado otro rol. Corre `/ai-flow:setup po`, `dev` o `lead` para cambiarlo. |
| `gh` responde "Repository not found" en un repo de Codimersa | `gh` está con tu cuenta personal. Cambia con `gh auth switch --user <cuenta de trabajo>`. |
| Claude dice "ai-flow guard: run the tests before opening the pull request" | El repo define `testCommand` en `.claude/ai-flow.json` y las pruebas no han pasado sobre el código actual. Claude debe correr ese comando solo, sin `\|\| true` ni pipes. Si cambia un archivo después, hay que correrlo otra vez. |
| Claude dice "ai-flow guard: … but the board shows …" | El tablero no aceptó el cambio de estado (una regla del proceso o alguien lo movió). Revisa el work item en Boards. |
| El check `ai-flow-checks` falla en el PR | Falta `AB#<id>` en el título o descripción, o hay un `Fixes AB#` en el PR o en un commit. Usa solo `AB#<id>`. |
| No aparece `/ai-flow:...` | Revisa que el plugin esté instalado y habilitado en `/plugin` y reinicia. |

## Mantener el plugin

- Cambios por PR, con revisión. Cada cambio se anota en [`CHANGELOG.md`](CHANGELOG.md) (primero bajo *Unreleased*).
- Cada cambio sube la versión en `plugins/ai-flow/.claude-plugin/plugin.json`, en `.claude-plugin/marketplace.json` y en `package.json` (las tres iguales).
- Valida antes de hacer merge: `claude plugin validate .` y `npm test` (pruebas del CLI, del hook de protección, del lanzador de Azure DevOps y del programa que baja la Wiki). Las pruebas no cubren el texto de las skills: un cambio ahí se prueba corriendo el comando en un repo de prueba.
- Al publicar una versión: mueve *Unreleased* a la versión nueva en el CHANGELOG, haz commit y crea el tag `ai-flow-v<versión>`.
- El grafo del código es opcional y usa Graphify (`uv tool install graphifyy`, cada dev en su máquina). Probado con Graphify 0.9.108: `take-task` y `create-epic` usan los comandos `update`, `extract --code-only`, `query`, `affected`, `explain` y `god-nodes`. Si alguno cambia en una versión nueva, hay que ajustar esas dos skills.
- Las skills dependen de los nombres de los agentes de BMAD (`bmad-agent-po`, `bmad-agent-pm`, …) y de Superpowers. Probado con BMAD 7.1.0. Si actualizan BMAD, prueben `create-epic` antes de publicar.
- El contenido del plugin (skills, plantillas) está en inglés; los agentes hablan con el usuario en su idioma.
