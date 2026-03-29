export const SAMPLE_MERMAID = `flowchart LR
    start([Start]) --> intake[Capture idea]
    intake --> draft[Draft notes]
    draft --> review{Looks good?}
    review -->|Yes| publish[Share diagram]
    review -->|No| revise[Revise]
    revise --> draft`;
