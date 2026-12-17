# El flujo completo

El resumen está en el [README](../README.md#cómo-funciona). Este es el recorrido entero, con cada decisión.

```mermaid
flowchart TD
    subgraph LEAD["Tech lead"]
        S["/orbit:setup lead<br/>prepara el repo"]
        MAP["/orbit:map<br/>Wiki: /Referencia"]
        AM["Job orbit-map<br/>actualiza /Referencia, sin revisar"]
    end

    subgraph PO["PO / PM"]
        CTX["/orbit:context<br/>contexto, mapa, ideas, épicas"]
        A["/orbit:idea<br/>Wiki: /Ideas (borrador)"]
        A2{"¿Queda algo<br/>por definir?"}
        B["/orbit:create-epic<br/>BMAD: PRD, diseño, arquitectura, historias"]
        C{"¿Aprueba<br/>cada etapa?"}
        D["Documentos en Wiki: /Epicas<br/>Historias en Boards: Draft"]
        ADD["/orbit:add-story<br/>historias que le faltaron a una épica"]
        REF["/orbit:refine<br/>cambia documentos e historias ya publicados"]
        BUG["Reporta un Bug en Boards<br/>pasos, esperado, actual"]
        E{"¿Historia o bug<br/>listo?"}
        AS["/orbit:assign o Boards<br/>To-Do + persona asignada"]
        N{"¿Pasa la prueba?"}
        O(["Done (en Boards)"])
    end

    subgraph DEV["Dev"]
        F["/orbit:take-task id<br/>Plan"]
        TE["/orbit:take-epic id<br/>planes de todas las historias liberadas"]
        GE{"¿Aprueba<br/>los planes?"}
        R["Bug: test que<br/>reproduce el fallo"]
        G{"¿Aprueba<br/>el plan?"}
        H["Tasks + rama feature/ o fix/<br/>Boards: In Progress"]
        I["TDD: test que falla, código, commit AB#id"]
        SEC["Seguridad antes de subir la rama<br/>secretos y, si el repo las tiene, revisiones"]
        J["Pull request con AB#id y línea Security<br/>Checks + revisión humana"]
        K{"¿Aprobado?"}
        L["Merge a main"]
        M["/orbit:sync<br/>Boards: Ready for testing"]
        X["Blocked<br/>con comentario"]
        SR["/orbit:security-review<br/>dev o tech lead: código que ya existe"]
    end

    S --> MAP
    MAP -. "lo leen" .-> CTX
    CTX --> A --> A2
    A2 -- "Sí: se retoma después" --> A
    A2 -- "No: idea lista" --> B --> C
    C -- "No, corregir" --> B
    C -- "Sí" --> D --> E
    BUG --> E
    D -. "algo quedó afuera" .-> ADD
    ADD -- "en borrador, bajo la épica" --> E
    ADD -. "cambia el PRD, el diseño o la arquitectura" .-> REF
    D -. "hay que cambiar algo" .-> REF
    REF -- "Wiki y Boards actualizados" --> E
    E -- "No, corregir en Boards" --> E
    E -- "Sí" --> AS --> F
    AS -- "toda la épica" --> TE --> GE
    GE -- "No" --> TE
    GE -- "Sí: una historia tras otra" --> H
    F -- "Historia" --> G
    F -- "Bug" --> R --> G
    G -- "No" --> F
    G -- "Sí" --> H --> I --> SEC --> J --> K
    SEC -. "secreto o hallazgo grave" .-> I
    I -. "algo externo lo frena" .-> X
    X -. "se resuelve" .-> I
    K -- "Cambios" --> I
    K -- "Sí" --> L --> M --> N
    N -- "No: vuelve a In Progress" --> I
    N -- "Sí" --> O
    L -. "después de cada épica" .-> MAP
    L -. "en cada merge, si el repo tiene el job" .-> AM
    AM -. "lo revisa el tech lead" .-> MAP
    SR -. "hallazgos en Draft" .-> E
```

Los rombos son decisiones de una persona: nada avanza sin ellas. Solo el PO pasa una historia o un bug a **To-Do** (en Boards o con `/orbit:assign`) y a **Done** (en Boards). Un bug no pasa por BMAD: el PO lo reporta en Boards y sigue el mismo camino desde To-Do.

Si a una épica le faltó algo, `/orbit:add-story` agrega las historias sin planear la épica otra vez: lee sus documentos y sus historias, avisa lo que ya está cubierto y publica las nuevas como borrador. Lo que cambia el PRD, el diseño o la arquitectura no entra por ahí: primero se cambia con `/orbit:refine`. Cada historia lleva etiquetas con lo que toca (`ui`, `data`, `security`), para filtrar el tablero.

Para cambiar algo ya publicado, `/orbit:refine` toma una historia o una épica: cambia cada documento con el agente que lo escribió y con la aprobación de siempre, sigue el cambio hasta las historias que toca, y publica las páginas de la Wiki y las historias juntas. Una historia que un dev ya tiene en progreso no se toca: queda un comentario para que el dev y el PO lo resuelvan.

En `/orbit:create-epic`, las pantallas del diseño son opcionales: antes de esa etapa el PO elige entre pantallas en HTML y un diseño solo en texto. La etapa de diseño y su aprobación no se saltan; sin pantallas, cada historia con interfaz dice qué ve la persona.

Una épica entera se toma con `/orbit:take-epic`: el dev aprueba juntos los planes de todas las historias liberadas y Claude las implementa una tras otra. Cada historia sigue teniendo su rama, sus Tasks y su pull request; la que depende de otra sin mergear sale de la rama de esa otra, y su pull request queda como borrador hasta que se mergea el de abajo. El detalle: [README](../README.md#tomar-una-épica-entera).

El mapa del código se actualiza de dos maneras: el tech lead con `/orbit:map`, o el job `orbit-map` después de cada merge, si el repo lo tiene. Lo que escribe el job queda marcado sin revisar hasta la siguiente vez que el tech lead corre `/orbit:map`. Qué necesita y qué conviene saber: [README](../README.md#el-mapa-al-día).

La configuración del tablero y de GitHub: [azure-boards-github-setup.md](azure-boards-github-setup.md).

## Dónde entra la seguridad

En el diagrama aparece en tres lugares. Cómo se enciende cada parte, y qué conviene saber antes, está en el [README](../README.md#seguridad).

- **Antes de subir la rama.** `take-task` busca claves, tokens y contraseñas en todos los commits de la rama, en cualquier repo. Si el repo tiene encendidas las revisiones, también revisa los cambios de las historias que tocan algo sensible, y en una de alto riesgo suma la revisión profunda. Con un secreto o un hallazgo grave en el código de la historia, vuelve al código: la rama no se sube hasta corregirlo.
- **En el pull request.** La descripción lleva una línea "Security" con lo que se revisó y lo que no. Si el repo tiene el check `orbit-security`, este busca secretos, dependencias con vulnerabilidades conocidas y código riesgoso. Empieza solo avisando.
- **Fuera del recorrido de una historia.** `/orbit:security-review` revisa código que ya existe. Con la aprobación de quien lo corre, sus hallazgos entran a Boards en Draft, y el PO decide qué hacer con ellos, como con cualquier historia o bug.

Lo que el diagrama no muestra: con las guías de OWASP encendidas, `create-epic` agrega al PRD los requisitos de seguridad que le faltan a una épica que toca algo sensible, y cada uno llega a su historia como criterio de aceptación.
