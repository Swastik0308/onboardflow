import { z } from 'zod';

export function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const dateSchema = z.string().refine(
  isValidDateString,
  'Use a valid date in YYYY-MM-DD format',
);

const emailSchema = z.string().trim().max(254).refine(
  (value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  'Use a valid email address or leave it blank',
);

const taskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(120),
  description: z.string().trim().max(1000).optional(),
  dueDate: dateSchema,
});

export const workflowInputSchema = z.object({
  businessName: z.string().trim().min(1, 'Business name is required').max(160),
  clientName: z.string().trim().min(1, 'Client name is required').max(160),
  clientEmail: emailSchema.optional(),
  clientCompany: z.string().trim().max(160).optional(),
  service: z.string().trim().min(1, 'Service is required').max(200),
  startDate: z.string().refine(
    isValidDateString,
    'Use a valid start date in YYYY-MM-DD format',
  ),
  welcomeMessage: z.string().trim().min(1, 'Welcome message is required').max(2000),
  tasks: z.array(taskSchema).min(1, 'Add at least one task').max(20),
  published: z.boolean().optional(),
});

export const editableWorkflowInputSchema = workflowInputSchema.extend({
  tasks: z.array(taskSchema.extend({ id: z.string().optional() })).min(1).max(20),
});
