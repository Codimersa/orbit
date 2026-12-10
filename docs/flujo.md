# El flujo completo

El resumen está en el [README](../README.md#cómo-funciona). Este es el recorrido entero, con cada decisión.

```mermaid
flowchart TD
    subgraph LEAD["Tech lead"]
        S["/orbit:setup lead<br/>prepara el repo"]
        MAP["/orbit:map<br/>Wiki: /Referencia"]
    end

    subgraph PO["PO / PM"]
        CTX["/orbit:context<br/>contexto, mapa, ideas, épicas"]
        A["/orbit:idea<br/>Wiki: /Ideas (borrador)"]
        A2{"¿Queda algo<br/>por definir?"}
        B["/orbit:create-epic<br/>BMAD: PRD, diseño, arquitectura, historias"]
        C{"¿Aprueba<br/>cada etapa?"}
        D["Documentos en Wiki: /Epicas<br/>Historias en Boards: Draft"]
        BUG["Reporta un Bug en Boards<br/>pasos, esperado, actual"]
        E{"¿Historia o bug<br/>listo?"}
        AS["/orbit:assign o Boards<br/>To-Do + persona asignada"]
        N{"¿Pasa la prueba?"}
        O(["Done (en Boards)"])
    end

    subgraph DEV["Dev"]
        F["/orbit:take-task id<br/>Plan"]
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
    E -- "No, corregir en Boards" --> E
    E -- "Sí" --> AS --> F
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
    SR -. "hallazgos en Draft" .-> E
```

Los rombos son decisiones de una persona: nada avanza sin ellas. Solo el PO pasa una historia o un bug a **To-Do** (en Boards o con `/orbit:assign`) y a **Done** (en Boards). Un bug no pasa por BMAD: el PO lo reporta en Boards y sigue el mismo camino desde To-Do.

La configuración del tablero y de GitHub: [azure-boards-github-setup.md](azure-boards-github-setup.md).

## Dónde entra la seguridad

En el diagrama aparece en tres lugares. Cómo se enciende cada parte, y qué conviene saber antes, está en el [README](../README.md#seguridad).

- **Antes de subir la rama.** `take-task` busca claves, tokens y contraseñas en todos los commits de la rama, en cualquier repo. Si el repo tiene encendidas las revisiones, también revisa los cambios de las historias que tocan algo sensible, y en una de alto riesgo suma la revisión profunda. Con un secreto o un hallazgo grave en el código de la historia, vuelve al código: la rama no se sube hasta corregirlo.
- **En el pull request.** La descripción lleva una línea "Security" con lo que se revisó y lo que no. Si el repo tiene el check `orbit-security`, este busca secretos, dependencias con vulnerabilidades conocidas y código riesgoso. Empieza solo avisando.
- **Fuera del recorrido de una historia.** `/orbit:security-review` revisa código que ya existe. Con la aprobación de quien lo corre, sus hallazgos entran a Boards en Draft, y el PO decide qué hacer con ellos, como con cualquier historia o bug.

Lo que el diagrama no muestra: con las guías de OWASP encendidas, `create-epic` agrega al PRD los requisitos de seguridad que le faltan a una épica que toca algo sensible, y cada uno llega a su historia como criterio de aceptación.
