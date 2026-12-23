const byId = (id) => document.getElementById(id);
const workflowId = new URLSearchParams(window.location.search).get('id');
let currentWorkflow = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function showMessage(message, type = '') {
  const element = byId('form-message');
  element.textContent = message;
  element.className = `form-message ${type}`;
}

function taskRow(task = {}) {
  const id = task.id || '';
  const title = task.title || '';
  const description = task.description || '';
  const dueDate = task.dueDate || new Date().toISOString().slice(0, 10);
  return `
    <div class="task-row" data-task-id="${escapeHtml(id)}">
      <label class="task-title">Task title<input class="task-title-input" value="${escapeHtml(title)}" required maxlength="120"></label>
      <label class="task-due">Due date<input class="task-due-input" type="date" value="${escapeHtml(dueDate)}" required></label>
      <label class="task-description">Description<textarea class="task-description-input" maxlength="1000">${escapeHtml(description)}</textarea></label>
      <button class="button danger small remove-task" type="button">Remove</button>
    </div>`;
}

function renderTasks(tasks) {
  byId('task-list').innerHTML = tasks.map(taskRow).join('');
}

function readForm() {
  return {
    businessName: byId('businessName').value,
    clientName: byId('clientName').value,
    clientCompany: byId('clientCompany').value,
    clientEmail: byId('clientEmail').value,
    service: byId('service').value,
    startDate: byId('startDate').value,
    welcomeMessage: byId('welcomeMessage').value,
    published: byId('published').checked,
    tasks: [...document.querySelectorAll('.task-row')].map((row) => ({
      id: row.dataset.taskId || undefined,
      title: row.querySelector('.task-title-input').value,
      description: row.querySelector('.task-description-input').value,
      dueDate: row.querySelector('.task-due-input').value,
    })),
  };
}

function showWorkflow(workflow) {
  currentWorkflow = workflow;
  for (const field of ['businessName', 'clientName', 'clientCompany', 'clientEmail', 'service', 'startDate', 'welcomeMessage']) {
    byId(field).value = workflow[field] || '';
  }
  byId('published').checked = workflow.published;
  renderTasks(workflow.tasks);
  byId('editor-message').hidden = true;
  byId('workflow-form').hidden = false;
  byId('portal-link').hidden = !workflow.published;
  if (workflow.published) byId('portal-link').href = workflow.portalPath;
}

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed: ${response.status}`);
  return body;
}

async function saveWorkflow(publish = false) {
  const button = byId('save-workflow');
  const publishButton = byId('publish-workflow');
  button.disabled = true;
  publishButton.disabled = true;
  showMessage('Saving…');
  try {
    const input = readForm();
    if (publish) input.published = true;
    const workflow = await request(`/api/workflows/${encodeURIComponent(workflowId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    showWorkflow(workflow);
    showMessage(publish ? 'Saved and published. Your client portal is live.' : 'Changes saved.', 'success');
  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    button.disabled = false;
    publishButton.disabled = false;
  }
}

byId('workflow-form').addEventListener('submit', (event) => {
  event.preventDefault();
  saveWorkflow(false);
});
byId('publish-workflow').addEventListener('click', () => saveWorkflow(true));
byId('add-task').addEventListener('click', () => {
  byId('task-list').insertAdjacentHTML('beforeend', taskRow());
});
byId('task-list').addEventListener('click', (event) => {
  if (!event.target.classList.contains('remove-task')) return;
  const rows = document.querySelectorAll('.task-row');
  if (rows.length === 1) {
    showMessage('Keep at least one task in the workflow.', 'error');
    return;
  }
  event.target.closest('.task-row').remove();
});

if (!workflowId) {
  byId('editor-message').textContent = 'No workflow ID was provided. Create one with Claude first.';
} else {
  request(`/api/workflows/${encodeURIComponent(workflowId)}`)
    .then(showWorkflow)
    .catch((error) => {
      byId('editor-message').textContent = error.message;
    });
}
