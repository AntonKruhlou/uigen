# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Initial setup
npm run setup          # install + prisma generate + prisma migrate dev

# Development
npm run dev            # Next.js dev server with Turbopack (uses node-compat.cjs preload for Node 25 SSR fix)
npm run dev:daemon     # Same, detached, logs to logs.txt

# Database
npx prisma studio      # Browse/edit DB
npm run db:reset       # Force-reset all migrations

# Tests
npm test               # Run all tests (Vitest)
npx vitest run src/lib/__tests__/file-system.test.ts  # Run a single test file
```

## Environment

`.env` must have:
```
AZURE_OPENAI_API_KEY=...          # If missing, MockLanguageModel is used (static fake response)
AZURE_OPENAI_ENDPOINT=...         # Defaults to https://ai-proxy.lab.epam.com
AZURE_OPENAI_API_VERSION=...      # Defaults to 2024-02-01
JWT_SECRET=...
```

## Architecture

**UIGen** is an AI-powered in-browser React component IDE. The user describes a component in chat, Azure OpenAI (GPT-4o-mini) generates code via tool calls, and the result renders in a live iframe preview — no real files are ever written to disk.

### Request Cycle

1. User types → `ChatProvider` (wraps Vercel AI SDK `useChat`) → POST `/api/chat` with message history + serialized virtual FS
2. `route.ts` reconstructs `VirtualFileSystem`, calls `streamText` (Claude `claude-haiku-4-5`) with two tools: `str_replace_editor` and `file_manager`
3. Claude responds with tool calls (e.g., create `/App.jsx`)
4. Streaming tool call events reach the client → `onToolCall` in `ChatProvider` → `handleToolCall` in `FileSystemContext` → mutates the in-memory `VirtualFileSystem` + increments `refreshTrigger`
5. `PreviewFrame` watches `refreshTrigger` → `createImportMap()` Babel-compiles each JSX/TSX file to a blob URL → builds an ES module import map → injects complete HTML into iframe `srcdoc`
6. On finish (authenticated + projectId): messages + FS serialized to Prisma `Project.messages`/`Project.data`

### Key Abstractions

**`VirtualFileSystem`** (`src/lib/file-system.ts`) — In-memory tree of `FileNode` objects in a `Map<string, FileNode>`. Supports CRUD, rename, serialize/deserialize, and text-editor operations (`viewFile`, `replaceInFile`, `insertInFile`). Never touches the real filesystem.

**Live Preview pipeline** (`src/lib/transform/jsx-transformer.ts`) — `@babel/standalone` compiles JSX/TSX to blob URL ESM modules. CDN imports: React from `esm.sh`, Tailwind from CDN. Third-party package imports are resolved to `esm.sh` URLs at runtime. Syntax errors display inline in the iframe.

**AI Tools** (`src/lib/tools/`) — `str_replace_editor` (view/create/str_replace/insert on VFS files) and `file_manager` (rename/delete). Defined using Vercel AI SDK `tool()` and executed server-side in the route, but their effects are replayed client-side via `onToolCall`.

**`MockLanguageModel`** (`src/lib/provider.ts`) — `LanguageModelV1` implementation returned when `ANTHROPIC_API_KEY` is absent. Streams a fixed 4-step sequence: create component → str_replace → create App.jsx → text summary.

### State Management

Two React contexts wrap the entire UI:
- `FileSystemProvider` (outer) — owns the `VirtualFileSystem` instance and `refreshTrigger`
- `ChatProvider` (inner) — owns `useChat` state, calls `handleToolCall` on tool events

### Auth

JWT sessions in `httpOnly` cookie `auth-token`, signed with `jose`. Passwords hashed with `bcrypt`. No third-party provider. Anonymous work is saved to `sessionStorage`; `useAuth` migrates it to a new project on sign-in/sign-up.

### Database

SQLite via Prisma. Two models:
- `User`: id, email (unique), hashed password
- `Project`: id, name, nullable `userId`, `messages` (JSON string), `data` (JSON string = serialized VFS)

### Node 25 Compatibility

`node-compat.cjs` (preloaded via `--require` in `dev`/`build` scripts) deletes `globalThis.localStorage`/`sessionStorage` to prevent Node 25's experimental Web Storage API from breaking SSR.
