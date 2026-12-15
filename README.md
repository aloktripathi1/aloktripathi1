### Hi, I'm Alok !!

I build AI/ML systems, agentic workflows and applied research projects with a focus on turning ideas into reliable, usable systems.

#### Contributions

* **[mem0](https://github.com/mem0ai/mem0):**
  - PR [#5415](https://github.com/mem0ai/mem0/pull/5415) added native `embed_batch()` support for Ollama
  - PR [#5609](https://github.com/mem0ai/mem0/pull/5609) added batch embedding across 5 providers
* **[Qdrant Client](https://github.com/qdrant/qdrant-client):** PR [#1224](https://github.com/qdrant/qdrant-client/pull/1224) fixed `MatchText` crashes on non-string payloads
* **[LlamaIndex](https://github.com/run-llama/llama_index):** PR [#22169](https://github.com/run-llama/llama_index/pull/22169) fixed async Qdrant `shard_identifier=0` handling
* **[Supermemory](https://github.com/supermemoryai/supermemory):** Fix merged via PR [#1799](https://github.com/supermemoryai/supermemory/pull/1799) – memory-search middleware now fails open instead of crashing chat completions on backend errors
* **[SelfGraph](https://github.com/hydra-db/selfgraph):**
  - PR [#513](https://github.com/hydra-db/selfgraph/pull/513) fixed `KuzuStore(read_only=True)` failing to open any database and closed the store on a failed open, in both the Python and TypeScript SDKs
  - PR [#532](https://github.com/hydra-db/selfgraph/pull/532) made the TypeScript Kuzu store raise a coded `StoreError` when it cannot open its database
  - PR [#1653](https://github.com/hydra-db/selfgraph/pull/1653) fixed quadratic-time `check_citations` on long runs of sentence stops and on repeated abbreviations, in both SDKs (reported as #1634)
