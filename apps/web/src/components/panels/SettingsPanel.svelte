<script lang="ts">
  import { trapFocus } from "../../lib/actions/focus-trap";
  import type { StartView, Theme } from "../../lib/shared/preferences";
  import type { AgentKey } from "../../lib/types";
  import { agentUrl, claudeCodeCommand, codexCommands, genericMcpJson, PROJECT_BRIEF } from "../../lib/agents/connect";
  import { localDayOf, shortDate } from "../../lib/shared/dates";

  export let views: readonly { readonly view: string; readonly label: string }[] = [];
  export let theme: Theme = "light";
  export let startView = "";
  export let onClose: () => void = () => {};
  export let onTheme: (next: Theme) => void = () => {};
  export let onStartView: (next: StartView) => void = () => {};
  export let onExport: () => void = () => {};
  export let onImport: (file: File) => void = () => {};

  export let importStatus = "";

  export let about: { version: string; license: string; source: string | null } | null = null;

  export let agentKeys: AgentKey[] = [];
  export let newAgent: { name: string; token: string } | null = null;
  export let onCreateAgent: (name: string) => void = () => {};
  export let onRevokeAgent: (key: AgentKey) => void = () => {};
  export let onRemoveAgent: (key: AgentKey) => void = () => {};
  export let onDismissAgent: () => void = () => {};

  let agentName = "";
  let copied = "";
  const url = agentUrl(typeof window === "undefined" ? "" : window.location.origin);

  function submitAgent() {
    const name = agentName.trim();
    if (!name) return;
    onCreateAgent(name);
    agentName = "";
  }

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copied = label;
    } catch {
      copied = "";
    }
  }

  function chooseBackup(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (file) onImport(file);

    input.value = "";
  }

  const THEMES: { value: Theme; label: string }[] = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ];
</script>

<div class="drawer" role="dialog" aria-modal="true" tabindex="-1" aria-label="Settings" use:trapFocus>
  <div class="drawer-head">
    <small>Preferences</small>
    <div class="drawer-tools"><button type="button" class="close" aria-label="Close settings" on:click={onClose}>×</button></div>
  </div>
  <h2 class="drawer-title">Settings</h2>
  <p class="panel-lede">Stored on this computer. None of these change your tasks.</p>

  <section class="panel-section" aria-labelledby="settings-appearance">
    <h3 id="settings-appearance">Appearance</h3>
    <p>Light or dark. Your choice is remembered on this computer.</p>
    <div class="theme-options" role="radiogroup" aria-label="Theme">
      {#each THEMES as option (option.value)}<button
          type="button"
          role="radio"
          aria-checked={theme === option.value}
          class:is-selected={theme === option.value}
          on:click={() => onTheme(option.value)}
        >
          {option.label}
        </button>{/each}
    </div>
  </section>

  <section class="panel-section" aria-labelledby="settings-start">
    <h3 id="settings-start">Start page</h3>
    <p>The view Taskazi opens on. You can still switch views at any time.</p>
    <div class="theme-options start-options" role="radiogroup" aria-label="Start page">
      {#each views as item (item.view)}<button
          type="button"
          role="radio"
          aria-checked={startView === item.view}
          class:is-selected={startView === item.view}
          on:click={() => onStartView(item.view as StartView)}
        >
          {item.label}
        </button>{/each}
    </div>
  </section>

  <section class="panel-section" aria-labelledby="settings-backup">
    <h3 id="settings-backup">Backup</h3>
    <p>Save a copy of the whole local database as one file.</p>
    <button type="button" on:click={onExport}>Export backup</button>
    <label class="import-picker">
      <span>Import a backup as new projects. Nothing already on this computer is changed.</span>
      <input
        type="file"
        accept=".sqlite,application/vnd.sqlite3,application/x-sqlite3"
        aria-label="Backup file to import"
        on:change={chooseBackup}
      />
    </label>
    {#if importStatus}<p class="import-status" role="status">{importStatus}</p>{/if}
  </section>

  <section class="panel-section" aria-labelledby="settings-agents">
    <h3 id="settings-agents">Agents</h3>
    <p>
      Connect Claude Code, Codex or another MCP client. Each connection gets its own key, which you can revoke at any time. Each project
      decides in Projects what agents may change.
    </p>
    <form class="agent-form" on:submit|preventDefault={submitAgent}>
      <label class="panel-field">Name for this agent<input bind:value={agentName} maxlength="40" placeholder="Claude Code" /></label>
      <button type="submit" disabled={!agentName.trim()}>Create key</button>
    </form>

    {#if newAgent}
      <div class="agent-setup" role="region" aria-label={`Setup for ${newAgent.name}`}>
        <p><strong>Copy this key now.</strong> It is not shown again. If you lose it, revoke it and create a new one.</p>
        <code class="agent-token">{newAgent.token}</code>
        {#each [{ label: "Claude Code", text: claudeCodeCommand(url, newAgent.token) }, { label: "Codex", text: codexCommands(url, newAgent.token) }, { label: "Other MCP clients (.mcp.json)", text: genericMcpJson(url, newAgent.token) }, { label: "Project instructions (CLAUDE.md or AGENTS.md)", text: PROJECT_BRIEF }] as block (block.label)}
          <div class="agent-block">
            <div class="agent-block-head">
              <span>{block.label}</span>
              <button type="button" aria-label={`Copy ${block.label}`} on:click={() => copy(block.label, block.text)}>Copy</button>
            </div>
            <pre>{block.text}</pre>
          </div>
        {/each}
        {#if copied}<p class="agent-copied" role="status">Copied {copied}.</p>{/if}
        <button type="button" on:click={onDismissAgent}>Done</button>
      </div>
    {/if}

    <ul class="panel-list agent-list" aria-label="Connected agents">
      {#each agentKeys as key (key.id)}
        <li class="agent-row">
          <span class="agent-name">{key.name}</span>
          <span class="muted agent-meta">{key.revokedAt ? "Revoked" : `Created ${shortDate(localDayOf(key.createdAt))}`}</span>
          {#if !key.revokedAt}<button type="button" aria-label={`Revoke ${key.name}`} on:click={() => onRevokeAgent(key)}>
              Revoke
            </button>{:else}<button
              type="button"
              class="agent-remove"
              aria-label={`Remove ${key.name} from the list`}
              title="Remove from the list"
              on:click={() => onRemoveAgent(key)}
            >
              ×
            </button>{/if}
        </li>
      {:else}
        <li class="muted">No agents connected yet.</li>
      {/each}
    </ul>
  </section>

  <section class="panel-section" aria-labelledby="settings-about">
    <h3 id="settings-about">About</h3>
    {#if about}
      <p>Taskazi {about.version}. Free software under the {about.license} licence.</p>
      {#if about.source}<p><a href={about.source} rel="noopener noreferrer" target="_blank">Source code for this copy</a></p>{/if}
      <p class="muted">You may study, change and share Taskazi under its licence. The LICENSE file in the project has the full terms.</p>
    {:else}
      <p class="muted">Version information is not available right now.</p>
    {/if}
    <p class="repo-link">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
      <a href="https://github.com/axb-labz/taskazi" rel="noopener noreferrer" target="_blank">axb-labz/taskazi</a>
    </p>
  </section>
</div>

<style>
  .agent-form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 8px;
    margin-top: 12px;
  }

  .agent-form .panel-field {
    flex: 1 1 200px;
    min-width: 0;
  }

  .agent-form input {
    min-height: 38px;
    padding: 0 10px;
    border: 1px solid var(--tz-border);
    border-radius: var(--tz-radius-md);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
  }

  .agent-setup {
    display: grid;
    gap: 14px;
    margin-top: 16px;
    padding: 16px;
    border: 1px solid var(--tz-border);
    border-radius: var(--tz-radius-lg);
    background: var(--tz-surface-muted);
  }

  .agent-setup p {
    margin: 0;
  }

  .agent-token {
    display: block;
    padding: 10px 12px;
    overflow-x: auto;
    border-radius: var(--tz-radius-md);
    background: var(--tz-surface);
    font-size: 13px;
    white-space: nowrap;
    user-select: all;
  }

  .agent-block {
    display: grid;
    gap: 6px;
    min-width: 0;
  }

  .agent-block-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-weight: 600;
    font-size: 14px;
  }

  .agent-block pre {
    margin: 0;
    padding: 10px 12px;
    max-width: 100%;
    overflow-x: auto;
    border-radius: var(--tz-radius-md);
    background: var(--tz-surface);
    font-size: 12px;
    line-height: 1.5;
    white-space: pre;
  }

  .agent-list {
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
  }

  .agent-list .agent-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 2px 12px;
    padding: 12px 0;
    border-top: 1px solid var(--tz-border);
  }

  .agent-list > li:not(.agent-row) {
    padding: 12px 0;
  }

  .agent-name {
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .agent-list .agent-meta {
    grid-column: 1;
    font-size: 13px;
  }

  .agent-list .agent-row > button {
    grid-column: 2;
    grid-row: 1 / span 2;
  }

  .agent-list .agent-remove {
    min-width: 32px;
    min-height: 32px;
    padding: 0;
    font-size: 18px;
    line-height: 1;
  }

  .agent-copied {
    color: var(--tz-muted);
    font-size: 13px;
  }

  .theme-options {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }

  .theme-options button {
    min-height: 38px;
    padding: 0 14px;
    border: 1px solid var(--tz-border);
    border-radius: var(--tz-radius-md);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .theme-options button[aria-checked="true"] {
    border-color: var(--tz-primary);
    background: var(--tz-primary);
    color: var(--tz-on-primary);
  }

  .panel-lede {
    margin: 0 0 24px;
    line-height: 1.5;
    color: var(--tz-muted);
  }

  .panel-section {
    display: grid;
    gap: 10px;
    padding: 20px 0;
    border-top: 1px solid var(--tz-border);
  }

  .panel-section h3 {
    margin: 0;
    font-family: var(--tz-font-display);
    font-size: 1.1rem;
    font-weight: 700;
  }

  .panel-section p {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--tz-muted);
  }

  .import-picker {
    display: grid;
    gap: 6px;
    font-size: 14px;
    color: var(--tz-muted);
  }

  .import-picker input[type="file"] {
    font: inherit;
    font-size: 13px;
    color: var(--tz-ink);
  }

  .import-picker input[type="file"]::file-selector-button {
    min-height: 38px;
    margin-right: 12px;
    padding: 0 14px;
    border: 1px solid var(--tz-border);
    border-radius: var(--tz-radius-md);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .import-status {
    margin: 0;
    font-size: 13px;
    color: var(--tz-ink);
  }

  .start-options {
    flex-wrap: nowrap;
    gap: 6px;
  }

  .start-options button {
    min-height: 32px;
    padding: 0 8px;
    font-size: 13px;
  }

  @media (max-width: 600px) {
    .start-options {
      flex-wrap: wrap;
    }
  }

  .repo-link {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
    font-size: 14px;
  }

  .repo-link svg {
    flex: none;
  }
</style>
