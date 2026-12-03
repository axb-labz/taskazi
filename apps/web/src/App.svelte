<script lang="ts">
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { filterVisibleTasks } from "./lib/tasks/task-view";
  import HomePage from "./pages/HomePage.svelte";
  import ListPage from "./pages/ListPage.svelte";
  import BoardPage from "./pages/BoardPage.svelte";
  import CalendarPage from "./pages/CalendarPage.svelte";
  import CanvasPage from "./pages/CanvasPage.svelte";
  import QuickDialogs from "./components/ui/QuickDialogs.svelte";
  import PanelOverlays from "./components/app/PanelOverlays.svelte";
  import TaskDrawer from "./components/panels/TaskDrawer.svelte";
  import AppTopbar from "./components/app/AppTopbar.svelte";
  import AppTabbar from "./components/app/AppTabbar.svelte";
  import CreateMenu from "./components/app/CreateMenu.svelte";
  import { COLOUR_CHOICES, DEFAULT_COLOUR } from "./lib/tasks/task-colour";
  import { columnOrder } from "./lib/tasks/column-order";
  import { boardColumnOf } from "./lib/tasks/task-list";
  import type { Reschedule } from "./lib/calendar/calendar-view";
  import type { CanvasOp } from "./lib/canvas/whiteboard";
  import { getInitialTheme, getStartView, setStartView, setTheme, type StartView, type Theme } from "./lib/shared/preferences";
  import type { CanvasHistoryEntry, Project, Task } from "./lib/types";
  import { readError, requireResponse, sendRequest } from "./lib/api/client";
  import { NAV } from "./lib/app/nav";
  import { newTaskRequest } from "./lib/tasks/new-task";
  import { createAgentSettings } from "./lib/app/agents";
  import { projectChanges } from "./lib/app/project-edit";
  import { createWorkspace } from "./lib/app/workspace";
  import { importSummary, saveBackup, uploadBackup } from "./lib/app/backup";
  import { sendCanvasOps } from "./lib/app/canvas-ops";
  import "./styles/drawer.css";

  let view: string = getStartView(window);
  let startView: StartView = getStartView(window);
  let query = "";
  let selected: Task | null = null;
  let taskDraft = "";
  let newTaskStart = "";
  let newTaskDue = "";
  let taskDraftDescription = "";
  let taskDraftPriority = "normal";

  let taskDraftColour: string = DEFAULT_COLOUR;
  let projectDraft = "";
  let projectDescriptionDraft = "";
  let taskDialogOpen = false;
  let projectDialogOpen = false;
  let fabOpen = false;
  let settingsOpen = false;
  let projectsOpen = false;
  let importStatus = "";

  let drawerEditing = false;
  $: if (!selected) drawerEditing = false;
  let theme: Theme = getInitialTheme();

  const ws = createWorkspace({
    isBusy: () => Boolean(drawerEditing || settingsOpen || projectsOpen || taskDialogOpen || projectDialogOpen || blockDialogTaskId),
    onChange: () => {
      if (selected) selected = get(ws.tasks).find((item) => item.id === selected?.id) ?? null;
    },
  });
  const { projects, project, tasks, canvasItems, apiState, error, send, write, load } = ws;

  let canvasHistoryOpen = false;
  let canvasHistory: CanvasHistoryEntry[] = [];
  $: if (canvasHistoryOpen && $canvasItems) void loadCanvasHistory();
  async function loadCanvasHistory() {
    const response = await send(`/api/projects/${get(project)}/canvas/history`);
    if (response?.ok) canvasHistory = (await response.json()) as CanvasHistoryEntry[];
  }

  $: visibleTasks = filterVisibleTasks($tasks, query);
  $: projectName = $projects.find((item) => item.id === $project)?.name ?? "Current project";
  $: projectDescription = $projects.find((item) => item.id === $project)?.description ?? "";

  function setThemeAndPersist(next: Theme) {
    theme = next;
    setTheme(window, next);
  }
  function chooseStartView(next: StartView) {
    startView = next;
    setStartView(window, next);
  }

  let blockDialogTaskId: string | null = null;
  let blockReasonDraft = "";

  function openNewTask(due = "") {
    newTaskDue = due;
    newTaskStart = "";
    taskDialogOpen = true;
  }
  async function submitTask(event: SubmitEvent) {
    event.preventDefault();
    if (!taskDraft.trim()) return;
    const body = newTaskRequest({
      title: taskDraft,
      description: taskDraftDescription,
      priority: taskDraftPriority,
      colour: taskDraftColour,
      start: newTaskStart,
      due: newTaskDue,
    });
    const response = await send(`/api/projects/${get(project)}/tasks`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response) return;
    if (!response.ok) {
      error.set(await readError(response));
      return;
    }
    const created = await response.json();
    taskDraft = "";
    taskDraftDescription = "";
    taskDraftPriority = "normal";
    taskDraftColour = DEFAULT_COLOUR;
    newTaskStart = "";
    newTaskDue = "";
    taskDialogOpen = false;
    await load("tasks");

    openTask(get(tasks).find((item) => item.id === created.id) ?? created);
  }

  async function submitProject(event: SubmitEvent) {
    event.preventDefault();
    if (!projectDraft.trim()) return;
    const response = await send("/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: projectDraft.trim(), description: projectDescriptionDraft.trim() }),
    });
    if (!response) return;
    if (!response.ok) {
      error.set(await readError(response));
      return;
    }
    const created = await response.json();
    projects.set([...get(projects), created]);
    project.set(created.id);
    tasks.set([]);
    canvasItems.set([]);
    projectDraft = "";
    projectDescriptionDraft = "";
    projectDialogOpen = false;
    view = "board";
    await load();
  }

  async function applyCanvasOps(ops: CanvasOp[]) {
    const failure = await sendCanvasOps(ops, get(project), send, readError);
    await load("canvas");

    if (failure) error.set(failure);
    return !failure;
  }

  async function saveProjectEdits(item: Project, rawName: string, rawDescription: string): Promise<boolean> {
    const name = rawName.trim();
    if (!name) {
      error.set("Project name is required");
      return false;
    }
    const changes = projectChanges(item, name, rawDescription.trim());
    if (!changes) return true;

    return write(`/api/projects/${item.id}`, "PATCH", changes);
  }
  async function deleteProject(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" with its tasks and whiteboard? This cannot be undone.`)) return;
    const response = await send(`/api/projects/${id}`, { method: "DELETE" });
    if (!response) return;
    if (!response.ok) {
      error.set(await readError(response));
      return;
    }

    const fallback = get(projects).find((item) => item.id !== id)?.id ?? "";
    if (get(project) === id && fallback) project.set(fallback);
    await load();
  }
  function switchProject(id: string) {
    project.set(id);
    selected = null;
    projectsOpen = false;
    void load();
  }

  function openTask(task: Task) {
    selected = task;
  }
  function closeTask() {
    selected = null;
  }

  async function patchSelected(body: Record<string, unknown>): Promise<boolean> {
    if (!selected) return false;
    return write(`/api/projects/${get(project)}/tasks/${selected.id}`, "PATCH", body);
  }
  async function markBlocked(reason: string): Promise<boolean> {
    if (!selected) return false;
    return write(`/api/projects/${get(project)}/tasks/${selected.id}/blocker`, "POST", { reason });
  }
  async function clearBlocker() {
    if (selected) await write(`/api/projects/${get(project)}/tasks/${selected.id}/unblock`, "POST");
  }
  async function deleteSelected() {
    if (!selected || !window.confirm(`Delete "${selected.title}"? This cannot be undone.`)) return;
    if (await write(`/api/projects/${get(project)}/tasks/${selected.id}`, "DELETE")) selected = null;
  }

  async function addNote(text: string): Promise<boolean> {
    if (!selected) return false;
    return write(`/api/projects/${get(project)}/tasks/${selected.id}/notes`, "POST", { text });
  }
  async function scheduleTask(taskId: string, patch: Reschedule) {
    await write(`/api/projects/${get(project)}/tasks/${taskId}`, "PATCH", patch);
  }
  function openTaskById(id: string) {
    const task = get(tasks).find((item) => item.id === id);
    if (task) openTask(task);
  }

  async function dropTask(taskId: string, status: string, ordered: string[]) {
    const current = get(tasks);
    const task = current.find((item) => item.id === taskId);
    if (!task) return;
    const id = get(project);
    if (boardColumnOf(task) !== status && !(await write(`/api/projects/${id}/tasks/${taskId}`, "PATCH", { status }))) return;
    const taskIds = columnOrder(get(tasks), status, ordered);
    if (taskIds.length > 1) await write(`/api/projects/${id}/reorder`, "POST", { status, taskIds });
  }
  async function createTaskIn(title: string, status: string) {
    await write(`/api/projects/${get(project)}/tasks`, "POST", { title, brief: "", status });
  }

  function openBlockDialog(taskId: string) {
    blockDialogTaskId = taskId;
    blockReasonDraft = "";
  }
  function closeBlockDialog() {
    blockDialogTaskId = null;
    blockReasonDraft = "";
  }
  async function submitBlock(event: SubmitEvent) {
    event.preventDefault();
    const reason = blockReasonDraft.trim();
    if (!reason || !blockDialogTaskId) return;
    if (await write(`/api/projects/${get(project)}/tasks/${blockDialogTaskId}/blocker`, "POST", { reason })) closeBlockDialog();
  }

  async function exportBackup() {
    const failure = await saveBackup(window, () => requireResponse("/api/export", { method: "POST" }), readError);
    if (failure) error.set(failure);
  }

  async function importBackup(file: File) {
    importStatus = "Importing…";
    const outcome = await uploadBackup(file, send, readError);
    if ("error" in outcome) {
      importStatus = "";
      if (outcome.error) error.set(outcome.error);
      return;
    }
    importStatus = importSummary(outcome.result);
    await load();
  }

  function onEscape(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (blockDialogTaskId) closeBlockDialog();
    else if (taskDialogOpen) taskDialogOpen = false;
    else if (projectDialogOpen) projectDialogOpen = false;
    else if (fabOpen) fabOpen = false;
    else if (selected) closeTask();
    else if (canvasHistoryOpen) canvasHistoryOpen = false;
    else if (settingsOpen) settingsOpen = false;
    else if (projectsOpen) projectsOpen = false;
  }

  const agents = createAgentSettings({
    sendRequest,
    write: (url, method, body) => write(url, method, body),
    readError,
    setError: (message) => error.set(message),
    confirm: (message) => window.confirm(message),
  });
  const { agentKeys, newAgent, about, loadAbout, loadAgentKeys, createAgent, revokeAgent, removeAgent } = agents;
  $: if (settingsOpen) void loadAgentKeys();
  $: if (!settingsOpen) newAgent.set(null);

  onMount(() => {
    setTheme(window, theme);
    void load();
    void loadAbout();
    return ws.start();
  });
</script>

<svelte:head><title>Taskazi · Project board</title></svelte:head>
<svelte:window on:keydown={onEscape} />

<main>
  <AppTopbar
    views={NAV}
    {view}
    {projectsOpen}
    onView={(next) => (view = next)}
    onOpenProjects={() => (projectsOpen = true)}
    onOpenSettings={() => (settingsOpen = true)}
  />

  {#if view === "home"}<HomePage
      {projectName}
      {projectDescription}
      tasks={$tasks}
      apiState={$apiState}
      onTaskSelect={openTaskById}
      onCreateTask={() => (taskDialogOpen = true)}
      onOpenView={(next) => (view = next)}
    />{:else if view === "canvas"}<CanvasPage
      items={$canvasItems}
      tasks={$tasks}
      onBatch={applyCanvasOps}
      onOpenTask={openTaskById}
      history={canvasHistory}
      historyOpen={canvasHistoryOpen}
      onHistoryToggle={() => (canvasHistoryOpen = !canvasHistoryOpen)}
    />{:else if view === "board"}<BoardPage
      {projectName}
      tasks={$tasks}
      onOpenTask={openTaskById}
      onDrop={dropTask}
      onCreate={createTaskIn}
      onBlock={openBlockDialog}
    />{:else if view === "list"}<ListPage
      {projectName}
      tasks={visibleTasks}
      onOpenTask={openTaskById}
    />{:else if view === "calendar"}<CalendarPage
      {projectName}
      tasks={visibleTasks}
      onTaskSelect={openTaskById}
      onSchedule={scheduleTask}
      onCreateOn={(date) => openNewTask(date)}
    />{/if}

  <PanelOverlays
    bind:projectsOpen
    bind:settingsOpen
    projects={$projects}
    currentId={$project}
    onSwitch={switchProject}
    onNewProject={() => (projectDialogOpen = true)}
    onSaveProject={saveProjectEdits}
    onDeleteProject={deleteProject}
    views={NAV}
    {theme}
    {startView}
    {importStatus}
    agentKeys={$agentKeys}
    about={$about}
    newAgent={$newAgent}
    onTheme={setThemeAndPersist}
    onStartView={chooseStartView}
    onExport={exportBackup}
    onImport={importBackup}
    onCreateAgent={createAgent}
    onRevokeAgent={revokeAgent}
    onRemoveAgent={removeAgent}
    onDismissAgent={() => newAgent.set(null)}
  />

  <AppTabbar views={NAV} {view} onView={(next) => (view = next)} />
  {#if $error}<p class="app-error" role="alert">
      {$error}<button type="button" aria-label="Dismiss error" on:click={() => error.set("")}>×</button>
    </p>{/if}
  {#if view !== "canvas"}<CreateMenu
      bind:fabOpen
      onNewTask={() => (taskDialogOpen = true)}
      onNewProject={() => (projectDialogOpen = true)}
    />{/if}
  <QuickDialogs
    blockTaskId={blockDialogTaskId}
    blockTitle={$tasks.find((item) => item.id === blockDialogTaskId)?.title ?? "This task"}
    bind:blockReasonDraft
    onBlockSubmit={submitBlock}
    onBlockClose={closeBlockDialog}
    bind:taskOpen={taskDialogOpen}
    bind:taskDraft
    bind:taskDraftDescription
    bind:taskDraftPriority
    bind:taskDraftColour
    bind:newTaskStart
    bind:newTaskDue
    colourChoices={COLOUR_CHOICES}
    onTaskSubmit={submitTask}
    bind:projectOpen={projectDialogOpen}
    bind:projectDraft
    bind:projectDescriptionDraft
    onProjectSubmit={submitProject}
  />

  {#if selected}{#key selected.id}<div class="overlay" role="presentation" on:click|self={closeTask}>
        <TaskDrawer
          bind:editing={drawerEditing}
          task={selected}
          colourChoices={COLOUR_CHOICES}
          onClose={closeTask}
          onPatch={patchSelected}
          onDelete={deleteSelected}
          onMarkBlocked={markBlocked}
          onClearBlocker={clearBlocker}
          onAddNote={addNote}
        />
      </div>{/key}{/if}
</main>

<style>
  .overlay {
    z-index: 60;
  }

  main {
    padding-bottom: 0;
  }

  @media (max-width: 760px) {
    main {
      padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
    }
  }
</style>
