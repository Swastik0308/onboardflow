import { randomBytes, randomUUID } from 'node:crypto';
import { editableWorkflowInputSchema, workflowInputSchema } from './validation.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function present(workflow) {
  if (!workflow) return null;
  const completed = workflow.tasks.filter((task) => task.completed).length;
  return {
    ...structuredClone(workflow),
    progress: workflow.tasks.length
      ? Math.round((completed / workflow.tasks.length) * 100)
      : 0,
    portalPath: `/p/${workflow.portalToken}`,
    completedTasks: completed,
  };
}

function newTask(task, previous) {
  const completed = previous?.completed ?? false;
  return {
    id: previous?.id ?? `task_${randomUUID()}`,
    title: task.title,
    description: task.description ?? '',
    dueDate: task.dueDate,
    completed,
    completedAt: completed ? previous.completedAt ?? new Date().toISOString() : null,
  };
}

export async function createWorkflow(store, input) {
  const parsed = workflowInputSchema.parse(input);
  return store.transact((data) => {
    const now = new Date().toISOString();
    const workflow = {
      id: `wf_${randomUUID()}`,
      portalToken: randomBytes(18).toString('base64url'),
      businessName: parsed.businessName,
      clientName: parsed.clientName,
      clientEmail: parsed.clientEmail ?? '',
      clientCompany: parsed.clientCompany ?? '',
      service: parsed.service,
      startDate: parsed.startDate,
      welcomeMessage: parsed.welcomeMessage,
      tasks: parsed.tasks.map((task) => newTask(task)),
      published: parsed.published === true,
      createdAt: now,
      updatedAt: now,
    };
    data.workflows.push(workflow);
    return structuredClone(workflow);
  });
}

export async function updateWorkflow(store, id, input) {
  const parsed = editableWorkflowInputSchema.parse(input);
  return store.transact((data) => {
    const index = data.workflows.findIndex((workflow) => workflow.id === id);
    if (index === -1) return null;
    const previous = data.workflows[index];
    const previousTasks = new Map(previous.tasks.map((task) => [task.id, task]));
    const now = new Date().toISOString();
    const tasks = parsed.tasks.map((task) => {
      const old = task.id ? previousTasks.get(task.id) : undefined;
      return newTask(task, old);
    });
    const updated = {
      ...previous,
      businessName: parsed.businessName,
      clientName: parsed.clientName,
      clientEmail: parsed.clientEmail ?? '',
      clientCompany: parsed.clientCompany ?? '',
      service: parsed.service,
      startDate: parsed.startDate,
      welcomeMessage: parsed.welcomeMessage,
      tasks,
      published: parsed.published ?? previous.published,
      updatedAt: now,
    };
    data.workflows[index] = updated;
    return structuredClone(updated);
  });
}

export async function getWorkflow(store, id) {
  const data = await store.snapshot();
  return present(data.workflows.find((workflow) => workflow.id === id));
}

export async function listWorkflows(store) {
  const data = await store.snapshot();
  return data.workflows
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(present);
}

export async function publishWorkflow(store, id) {
  return store.transact((data) => {
    const workflow = data.workflows.find((item) => item.id === id);
    if (!workflow) return null;
    workflow.published = true;
    workflow.updatedAt = new Date().toISOString();
    return structuredClone(workflow);
  });
}

export async function setTaskCompletion(store, { workflowId, portalToken, taskId, completed }) {
  if (typeof completed !== 'boolean') {
    const error = new Error('completed must be a boolean');
    error.status = 400;
    throw error;
  }
  return store.transact((data) => {
    const workflow = portalToken
      ? data.workflows.find((item) => item.portalToken === portalToken)
      : data.workflows.find((item) => item.id === workflowId);
    if (!workflow || (portalToken && !workflow.published)) return null;
    const task = workflow.tasks.find((item) => item.id === taskId);
    if (!task) return null;
    task.completed = completed;
    task.completedAt = completed ? new Date().toISOString() : null;
    workflow.updatedAt = new Date().toISOString();
    return structuredClone(workflow);
  });
}

export async function getPortalWorkflow(store, token) {
  const data = await store.snapshot();
  const workflow = data.workflows.find(
    (item) => item.portalToken === token && item.published,
  );
  return present(workflow);
}

function dayNumber(value) {
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(time) ? null : time;
}

export async function listReminders(store, now = new Date()) {
  const data = await store.snapshot();
  const today = dayNumber(now.toISOString().slice(0, 10));
  const horizon = today + 2 * DAY_MS;
  const reminders = [];
  for (const workflow of data.workflows) {
    if (!workflow.published) continue;
    for (const task of workflow.tasks) {
      if (task.completed) continue;
      const due = dayNumber(task.dueDate);
      if (due === null || due > horizon) continue;
      reminders.push({
        id: `${workflow.id}:${task.id}`,
        workflowId: workflow.id,
        clientName: workflow.clientName,
        businessName: workflow.businessName,
        taskTitle: task.title,
        dueDate: task.dueDate,
        portalPath: `/p/${workflow.portalToken}`,
        state: due < today ? 'overdue' : due === today ? 'due_today' : 'upcoming',
      });
    }
  }
  return reminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export { present };
