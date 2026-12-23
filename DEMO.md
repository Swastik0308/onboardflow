# OnboardFlow assignment demo notes

Replace the bracketed founder details and assumptions before recording. Keep the video to five minutes or less.

## Pitch outline

1. **Who you are — 45 seconds**  
   “I’m [name], and my background is [relevant background]. I built OnboardFlow because onboarding work keeps happening after the chat ends.”

2. **Your best work — 30 seconds**  
   “One result I’m proud of is [specific achievement]. The proof is [number, metric, or before/after result].”

3. **Why this business will win — 1 minute**  
   OnboardFlow is for freelancers and small agencies that need a reliable client onboarding portal. Claude writes the plan through MCP. OnboardFlow provides the persistent portal, editing, task tracking, and reminder queue. The customer does not pay the app a per-use AI fee; the app only needs hosting.

4. **Demo — 2 minutes**  
   - Open the dashboard and show the sample workflow.
   - In Claude, ask it to use `create_onboarding_workflow` for a new client with a service, start date, welcome message, and three tasks.
   - Show the new workflow appear on the dashboard.
   - Open the editor, change the welcome message or a task, and save.
   - Publish the portal and open it as the client.
   - Check off a task and show the progress update.

5. **The money — 45 seconds**  
   Illustrative model to validate with real hosting pricing: charge **$29/month per active client portal**. There are no per-AI-call charges in the app; infrastructure is the main operating cost. A possible first-100-customer motion is [your channel]. After one year: [target]. After three years: [target].

## Suggested demo prompt

```text
Create an onboarding workflow for Acme & Co. with Northstar Studio as my business.
The service is Brand refresh and launch. Start today and publish the portal.
Use this welcome message: Welcome to your onboarding hub. Complete these steps and we will keep everything moving.
Create these tasks: Book the kickoff call due today; Share brand assets due in two days; Approve the launch checklist due in seven days.
```

## Submission checklist

- [ ] Public live app URL
- [ ] Public MCP URL and simple connection steps
- [ ] Sample published client portal
- [ ] Video of 5 minutes or less
- [ ] No AI provider keys or AI runtime calls in the deployed app
- [ ] Persistence enabled on the hosting provider
