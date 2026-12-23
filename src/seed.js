import { createWorkflow, listWorkflows, present } from './workflows.js';
import { Store } from './store.js';

const store = new Store(process.env.DATA_FILE || 'data/onboardflow.json');
await store.init();
const existing = await listWorkflows(store);
const duplicate = existing.find(
  (workflow) => workflow.businessName === 'Northstar Studio' && workflow.clientName === 'Acme & Co.',
);

const dateOffset = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const workflow = duplicate ?? await createWorkflow(store, {
  businessName: 'Northstar Studio',
  clientName: 'Acme & Co.',
  clientCompany: 'Acme & Co.',
  clientEmail: 'hello@acme.example',
  service: 'Brand refresh and launch',
  startDate: dateOffset(0),
  welcomeMessage: 'Welcome to your onboarding hub. Complete these steps and we will keep everything moving.',
  published: true,
  tasks: [
    { title: 'Book the kickoff call', description: 'Choose a time that works for both teams.', dueDate: dateOffset(0) },
    { title: 'Share brand assets', description: 'Upload your logo, colors, and existing guidelines.', dueDate: dateOffset(2) },
    { title: 'Approve the launch checklist', description: 'Review the final checklist before launch.', dueDate: dateOffset(7) },
  ],
});

console.log(JSON.stringify(present(workflow), null, 2));
console.log(`\nDashboard: http://localhost:${process.env.PORT || 3000}`);
console.log(`Client portal: http://localhost:${process.env.PORT || 3000}${present(workflow).portalPath}`);
