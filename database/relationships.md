# Database relationship overview

- `clients (1) -> (many) projects` via `projects.client_id`
- `users (1) -> (many) projects` via `projects.created_by`
- `projects (1) -> (many) tasks` via `tasks.project_id`
- `users (1) -> (many) tasks` via `tasks.assigned_to`
- `tasks (1) -> (many) submissions` via `submissions.task_id`
- `users (1) -> (many) submissions` via `submissions.submitted_by`
- `submissions (1) -> (many) reviews` via `reviews.submission_id`
- `users (1) -> (many) reviews` via `reviews.reviewer_id`
- `users/projects (1) -> (many) activity_logs` via nullable foreign keys

All SQL calls in the API use parameter placeholders (`?`) to avoid building SQL from raw user input.
