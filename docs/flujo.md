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
        J["Pull request con AB#id<br/>Checks + revisión humana"]
        K{"¿Aprobado?"}
        L["Merge a main"]
        M["/orbit:sync<br/>Boards: Ready for testing"]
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

Los rombos son decisiones de una persona: nada avanza sin ellas. Solo el PO pasa una historia o un bug a **To-Do** (en Boards o con `/orbit:assign`) y a **Done** (en Boards). Un bug no pasa por BMAD: el PO lo reporta en Boards y sigue el mismo camino desde To-Do.

La configuración del tablero y de GitHub: [azure-boards-github-setup.md](azure-boards-github-setup.md).
