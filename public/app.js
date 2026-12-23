const byId = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

function formatDate(value) {
  if (!value) return 'Not set';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function workflowCard(workflow) {
  const status = workflow.published ? 'published' : 'draft';
  const portalAction = workflow.published
    ? `<a class="button small secondary" href="${escapeHtml(workflow.portalPath)}" target="_blank" rel="noreferrer">Open portal</a>`
    : '<span class="status draft">Publish to share</span>';
  return `
    <article class="workflow-card">
      <div class="workflow-top">
        <div>
          <div class="workflow-client">${escapeHtml(workflow.clientName)}</div>
          <div class="workflow-service">${escapeHtml(workflow.businessName)} · ${escapeHtml(workflow.service)}</div>
        </div>
        <span class="status ${status}">${status === 'published' ? 'Live portal' : 'Draft'}</span>
      </div>
      <div class="progress-track" aria-label="${workflow.progress}% complete"><div class="progress-fill" style="width: ${Number(workflow.progress) || 0}%"></div></div>
      <div class="progress-meta"><span>${workflow.completedTasks} of ${workflow.tasks.length} tasks complete</span><span>Starts ${escapeHtml(formatDate(workflow.startDate))}</span></div>
      <div class="workflow-actions">
        <a class="button small" href="/edit.html?id=${encodeURIComponent(workflow.id)}">Edit workflow</a>
        ${portalAction}
      </div>
    </article>`;
}

function reminderItem(reminder) {
  const labels = { overdue: 'Overdue', due_today: 'Due today', upcoming: 'Due soon' };
  return `
    <div class="reminder">
      <div><div class="reminder-title">${escapeHtml(reminder.taskTitle)}</div><div class="reminder-meta">${escapeHtml(reminder.clientName)} · ${escapeHtml(formatDate(reminder.dueDate))}</div></div>
      <span class="reminder-state ${escapeHtml(reminder.state)}">${labels[reminder.state] || escapeHtml(reminder.state)}</span>
    </div>`;
}

async function loadDashboard() {
  try {
    const [workflows, reminders] = await Promise.all([getJson('/api/workflows'), getJson('/api/reminders')]);
    byId('stat-workflows').textContent = workflows.length;
    byId('stat-published').textContent = workflows.filter((workflow) => workflow.published).length;
    byId('stat-completed').textContent = workflows.reduce((total, workflow) => total + workflow.completedTasks, 0);
    byId('workflows').innerHTML = workflows.length
      ? workflows.map(workflowCard).join('')
      : '<div class="empty"><strong>No workflows yet</strong>Use the MCP tool <code>create_onboarding_workflow</code> in Claude to create the first one.</div>';
    byId('reminders').innerHTML = reminders.length
      ? reminders.map(reminderItem).join('')
      : '<div class="empty">No reminders due in the next two days.</div>';
    byId('mcp-endpoint').textContent = `${window.location.origin}/mcp`;
  } catch (error) {
    byId('workflows').innerHTML = `<div class="empty"><strong>Could not load the dashboard</strong>${escapeHtml(error.message)}</div>`;
  }
}

loadDashboard();
