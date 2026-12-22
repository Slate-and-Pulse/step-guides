# Step Guides Library (`Slate-and-Pulse/step-guides`)

> **Open, Git version-controlled interactive how-to guides** built with [Step Guide Studio](https://stepguide.studio/).
> Every guide is stored as clean, diffable `.stepguide` JSON in Git, validated in CI, and compiled into a zero-login, single-file offline HTML walkthrough.

## Why Version-Controlled Guides Beat Proprietary Cloud SOP Tools

| Capability | Proprietary Cloud SOP SaaS | This Repo (`.stepguide` + Git) |
| :--- | :--- | :--- |
| **Version control & PR review** | Locked inside a hosted web workspace | Plain JSON diffs in GitHub PRs with commit history |
| **AI agent & Playwright upkeep** | Manual re-recording when a button moves | Coding agents run Playwright to spot UI changes, update screenshots/hotspots, and open a PR |
| **Reader experience** | Cloud viewer behind SaaS links or seat limits | Single-file offline `.html` anyone can open or download with zero login |
| **Privacy & PII redaction** | Often CSS overlay blurs over uploaded originals | Destructive pixel-baked redaction enforced at CI export time (`--bake`) |
| **Ownership** | Breaks if subscription lapses | 100% portable open schema; host anywhere on GitHub Pages, Cloudflare, or intranet |

## Repository Structure

```text
step-guides/
├── guides/
│   ├── step-guide-studio-quickstart/
│   │   ├── guide.stepguide         # Canonical deterministic JSON (0..10000 coordinates)
│   │   ├── meta.json               # Catalog category, tags, and Playwright target info
│   │   └── assets/                 # Sidecar PNG/WebP screenshots
│   ├── github-ssh-key-setup/
│   ├── cloudflare-dns-custom-domain/
│   └── playwright-auto-updating-guides/
├── scripts/
│   ├── build-catalog.mjs           # Validates, exports single-file HTML, builds site/index.html
│   └── refresh-guide-playwright.mjs # Template for Playwright + AI agent UI-drift refresh
├── .github/workflows/
│   └── build-and-publish.yml       # Auto-validates PRs & publishes static site to GitHub Pages
├── ROADMAP.md                      # Curated queue of popular guides to add next
└── package.json
```

## Local Usage

```bash
# 1. Validate every .stepguide file with strict schema + lint checks
npm run validate

# 2. Export all guides to single-file offline HTML + build the browsable catalog in site/
npm run build:site

# 3. Preview the generated catalog locally
npx serve site
```

## Use Step Guide Studio MCP Server (AI Coding Agents)

Every guide in this repository can be created, inspected, and refreshed automatically by AI coding agents using the local `stdio` MCP server (`step-guide-studio` on npm, Official MCP Registry `io.github.Slate-and-Pulse/step-guide-studio`) paired with Microsoft's `@playwright/mcp`:

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest"]
    },
    "step-guide-studio": {
      "command": "npx",
      "args": ["-y", "step-guide-studio", "mcp", "--root", "."]
    }
  }
}
```

- **Playwright Fixture & Reporter:** `npm install -D playwright-stepguide`
- **GitHub Action:** `Slate-and-Pulse/stepguide-action@v1`
- **Free Offline Web Studio:** https://stepguide.studio/app/
- **VS Code / Open VSX Extension:** `slate-and-pulse.stepguide`

## Contributing a Guide (Humans or AI Agents)

1. Create a folder under `guides/<slug>/` with `meta.json` and `guide.stepguide` (you can author it visually in [stepguide.studio/app/](https://stepguide.studio/app/), in VS Code with the free `slate-and-pulse.stepguide` extension, or via an AI agent + Playwright).
2. Run `npm run validate` to verify canonical JSON, normalized coordinates, safe Markdown/SVG, and zero missing assets.
3. Run `npm run build:site` and open `site/guides/<slug>.html` locally to test Tour Mode and Guide Mode offline.
4. Open a Pull Request - GitHub Actions automatically validates your `.stepguide` diff and publishes the updated interactive walkthrough on merge.

## Publishing This Scaffold as a Standalone Public Repo

When ready to launch publicly on GitHub:

```bash
cp -r examples/step-guides-library ../step-guides
cd ../step-guides
git init -b main
git add .
git commit -m "feat: initial open step-guides library scaffold"
gh repo create Slate-and-Pulse/step-guides --public --source=. --push
```

Then enable **Settings -> Pages -> Source: GitHub Actions** on the new public repository.
