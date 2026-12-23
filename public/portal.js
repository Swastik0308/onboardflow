const byId = (id) => document.getElementById(id);
const pathToken = window.location.pathname.startsWith('/p/')
  ? decodeURIComponent(window.location.pathname.slice(3))
  : new URLSearchParams(window.location.search).get('token');
let portalWorkflow = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(value) {
  if (!value) return 'Not set';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function renderPortal(workflow) {
  portalWorkflow = workflow;
  document.title = `${workflow.clientName} onboarding · OnboardFlow`;
  byId('portal-content').innerHTML = `
    <article class="portal-card">
      <div class="portal-banner">
        <p class="eyebrow">${escapeHtml(workflow.businessName)} · Client onboarding</p>
        <h1>Hello, ${escapeHtml(workflow.clientName)}.</h1>
        <p>${escapeHtml(workflow.welcomeMessage)}</p>
      </div>
      <div class="portal-body">
        <div class="portal-meta"><span><strong>Service:</strong> ${escapeHtml(workflow.service)}</span><span><strong>Starts:</strong> ${escapeHtml(formatDate(workflow.startDate))}</span></div>
        <div class="progress-meta"><span>Your progress</span><span>${workflow.completedTasks} of ${workflow.tasks.length} complete</span></div>
        <div class="progress-track portal-progress"><div class="progress-fill" style="width: ${Number(workflow.progress) || 0}%"></div></div>
        <h2>Your next steps</h2>
        <div id="portal-tasks">
          ${workflow.tasks.map((task) => `
            <label class="portal-task ${task.completed ? 'completed' : ''}">
              <input type="checkbox" data-task-id="${escapeHtml(task.id)}" ${task.completed ? 'checked' : ''}>
              <span><span class="portal-task-title">${escapeHtml(task.title)}</span>${task.description ? `<span class="portal-task-description">${escapeHtml(task.description)}</span>` : ''}<span class="portal-task-due">Due ${escapeHtml(formatDate(task.dueDate))}</span></span>
            </label>`).join('')}
        </div>
      </div>
    </article>`;
}

async function loadPortal() {
  if (!pathToken) {
    byId('portal-content').innerHTML = '<div class="error-card"><h2>Portal link is missing</h2><p>Ask the workflow owner for your personal portal link.</p></div>';
    return;
  }
  try {
    const response = await fetch(`/api/portal/${encodeURIComponent(pathToken)}`);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Portal not found');
    renderPortal(body);
  } catch (error) {
    byId('portal-content').innerHTML = `<div class="error-card"><h2>Portal unavailable</h2><p>${escapeHtml(error.message)}</p></div>`;
  }
}

document.addEventListener('change', async (event) => {
  const checkbox = event.target.closest('input[data-task-id]');
  if (!checkbox || !portalWorkflow) return;
  checkbox.disabled = true;
  try {
    const response = await fetch(`/api/portal/${encodeURIComponent(pathToken)}/tasks/${encodeURIComponent(checkbox.dataset.taskId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: checkbox.checked }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Could not update task');
    renderPortal(body);
  } catch (error) {
    checkbox.checked = !checkbox.checked;
    checkbox.disabled = false;
    window.alert(error.message);
  }
});

loadPortal();
