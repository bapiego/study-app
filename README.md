# Study Den

A small study web app for two pupils (Basic 3 and Basic 5). Each child signs in with a PIN and sees only their own class's subjects: notes, flashcards, quizzes, "Sort it!" and practice papers, plus a quiz race against the computer and head-to-head duels between two phones.

- Hosting: GitHub Pages serves this folder as it is. There is no build step.
- Data: Supabase holds the logins, the subject packs (table `subjects`, one revision-pack HTML file per subject) and the saved scores (table `attempts`). Row-level security keeps each child to their own class and their own scores. The parent login can see both.
- Adding or updating a subject: put the new revision-pack HTML into `subjects.data.html` for that subject id. The app reads the pack's notes, cards, quiz, sort sets and paper when it loads (see `pack.js`).
