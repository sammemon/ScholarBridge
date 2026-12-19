# ScholarMind agent workflows

Navigator reads academic preferences, the published catalogue, and verified mentor availability. It checks an explicit qualification or call answers, ranks directory entries with the existing weighted model, and links the next steps to Explore. Copilot reads approval and assignment counts scoped to the caller. Sentinel reads aggregate review queues and leaves document analysis in the private admin case.

The planner selects tools from the authenticated role and typed intent. It runs up to three reads within a ten-second budget. A student explicitly saves a proposed action through the existing idempotent preparation RPC.

In Mentors, a student can draft a request from preferences, edit the text and explicitly send it. Inside a case, Navigator and Copilot look up the signed-in participant, then review the goal and up to 100 assigned tasks in due-date order. Pending requests show a first-meeting agenda. Active reviews identify overdue work and the next priority. After expiry or completion only the student can request the handover summary. Cancelled and declined cases are excluded. The agenda uses rules and task status. No messages, notes or documents are sent to a model.
