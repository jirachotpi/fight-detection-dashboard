# 🌿 Git Branching & Team Workflow Rules

All coding work must strictly comply with the following git workflow rules:

1. **Never work directly on `main` branch**: Always create a dedicated branch (`git checkout -b <type>/<description>`).
2. **Before Work Notification**: Always report to the user the git commands used before starting work (`git checkout main`, `git pull origin main`, `git checkout -b ...`).
3. **After Work Push & Notification**: Always run build test, commit, push branch to remote (`git push -u origin <branch-name>`), and report the performed git commands and PR creation link to the user.
