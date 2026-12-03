<script lang="ts">
  import type { ComponentProps } from "svelte";
  import ProjectsPanel from "../panels/ProjectsPanel.svelte";
  import SettingsPanel from "../panels/SettingsPanel.svelte";

  type ProjectsProps = ComponentProps<ProjectsPanel>;
  type SettingsProps = ComponentProps<SettingsPanel>;

  export let projectsOpen = false;
  export let settingsOpen = false;
  export let projects: ProjectsProps["projects"] = [];
  export let currentId: ProjectsProps["currentId"] = "";
  export let onSwitch: ProjectsProps["onSwitch"];
  export let onNewProject: () => void;
  export let onSaveProject: ProjectsProps["onSave"];
  export let onDeleteProject: ProjectsProps["onDelete"];

  export let views: SettingsProps["views"];
  export let theme: SettingsProps["theme"];
  export let startView: SettingsProps["startView"];
  export let importStatus: SettingsProps["importStatus"] = "";
  export let agentKeys: SettingsProps["agentKeys"] = [];
  export let about: SettingsProps["about"] = null;
  export let newAgent: SettingsProps["newAgent"] = null;
  export let onTheme: SettingsProps["onTheme"];
  export let onStartView: SettingsProps["onStartView"];
  export let onExport: SettingsProps["onExport"];
  export let onImport: SettingsProps["onImport"];
  export let onCreateAgent: SettingsProps["onCreateAgent"];
  export let onRevokeAgent: SettingsProps["onRevokeAgent"];
  export let onRemoveAgent: SettingsProps["onRemoveAgent"];
  export let onDismissAgent: SettingsProps["onDismissAgent"];
</script>

{#if projectsOpen}<div class="overlay" role="presentation" on:click|self={() => (projectsOpen = false)}>
    <ProjectsPanel
      {projects}
      {currentId}
      onClose={() => (projectsOpen = false)}
      {onSwitch}
      onNew={() => {
        projectsOpen = false;
        onNewProject();
      }}
      onSave={onSaveProject}
      onDelete={onDeleteProject}
    />
  </div>{/if}

{#if settingsOpen}<div class="overlay" role="presentation" on:click|self={() => (settingsOpen = false)}>
    <SettingsPanel
      {views}
      {theme}
      {startView}
      onClose={() => (settingsOpen = false)}
      {onTheme}
      {onStartView}
      {onExport}
      {onImport}
      {importStatus}
      {agentKeys}
      {about}
      {newAgent}
      {onCreateAgent}
      {onRevokeAgent}
      {onRemoveAgent}
      {onDismissAgent}
    />
  </div>{/if}

<style>
  .overlay {
    z-index: 60;
  }
</style>
