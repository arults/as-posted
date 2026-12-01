# As Posted

If it isn't on the board, this desk may not say it.

A visitor asks the desk a question. The page shows that desk's published board. The in-browser runtime may only return an exact sentence from it, or **Not posted.** A question for the other desk is refused until the visitor approves loading that desk's published agent network.

This is a sample shop (Loft Hire), not a live hire desk. The default reader uses no API key. A visitor may optionally bring their own model. The key stays in the browser and is sent only to the router they name. The cite gate still refuses any sentence that is not on the board.

## Public site

- Preview: https://asposted.vercel.app/
- [agent-manifest.json](./site/agent-manifest.json)
- [Counter network](./site/counter.network.json)
- [Hire network](./site/hire.network.json)
- [Runtime](./site/runtime/runtime.mjs)

## Open Agentic Web

Built to the [minimum viable specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) (MVP Profile 0.3) for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). Official close: 12 January 2027, 00:00 Asia/Hong_Kong.

The site publishes:

- a public `agent-manifest.json` with two networks (`counter`, `hire`), each with `front_man` and a resolved `.network.json`
- an in-browser `runtime` that parses, validates, runs the front agent, calls the read-only `read_board` site action, and loads a peer network only after consent
- an interface for people (and, through the public artifacts, for other agents)
- an optional “Use your own model” panel; the key stays in the browser and is never sent to a peer site

Honesty about this slice: both desks are on one origin. Cross-origin peer load is implemented and tested as a closed-policy refusal, but is not enabled on the live site. There is no public MCP facade.

## Tests

```bash
npm test
```

29 tests, including the cite gate, Sunday as Not posted, hire-desk consent, the official network validator, a visitor's own model, the first-visit line, and that visitor keys are not sent to a peer fetch. GitHub Actions runs the same command on pull requests and on pushes to `main`.

## License

MIT. © 2026 Arul Thiyagarajan Saravanan.

This project has not been submitted to the Open Agentic Web Challenge. Official rules require a public YouTube video of the entrant explaining the project, not AI-generated. That recording has not been made.
