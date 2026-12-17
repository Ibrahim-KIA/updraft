# Updraft: Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026 submission pack

**Deadline: 12 January 2027, 11:00 AM Pacific = 8:00 PM Lagos.** Devpost: cloud9.devpost.com. **Category 3: Event Mini Game.**
**Prizes:** best in category $6,000 plus a GDC ticket and paid trip, a year of JetBrains All Products and Cloud9 gear; runner-up $2,000. Bonus "Best AI-Powered Workflow Story" $1,000.
**Judging (27 January to 3 February):** five criteria: technological implementation, including how deeply and skilfully JetBrains tools were used; design; potential impact; quality of the idea; presentation (video up to 3 minutes, public on YouTube).
**Must have:** at least one JetBrains tool used for real (WebStorm, Junie, Rider and so on), a public repository with a licence at its root (committing `.idea` and `.junie` is encouraged), a playable link, a description saying which JetBrains tools did what, a methodology write-up, and the video.

## Steps that are yours, in order

1. **Register** on cloud9.devpost.com and accept its rules. JetBrains then emails free trial codes within 5 business days, so do this soon.
2. Done: the code is public at https://github.com/Ibrahim-KIA/updraft (MIT licence), and the game is live at https://updraft-booth.vercel.app/ (leaderboard screen: /board.html) on Vercel's free plan. Each push to the repository redeploys it.
3. **Use a JetBrains tool for real.** Judges score this. With the trial code, either:
   - open the repository in **WebStorm**, start **Junie**, and give it the three tasks below, or
   - install the **Junie GitHub Action** on the repository (in the Junie command-line tool, `/install-github-action`) with your Junie key as a repository secret. I then open the three tasks as GitHub issues and Junie answers them with pull requests, which you or I merge after the tests pass.
   Either way, the record of Junie's work goes in `JETBRAINS.md`, and that becomes the bonus "AI-Powered Workflow Story".
4. **Record the video**, or tell me and I'll prepare a screen-capture script you can follow in 10 minutes.
5. **Press Submit** on Devpost. I'll have every field filled; you take control of my browser for the terms box and Submit.

### Three tasks to give Junie (real improvements, each with a test)
1. "Add a colour-blind friendly palette option to the booth settings (Ctrl+Shift+O). Keep player 1 and player 2 easy to tell apart. Add a test for the saved setting."
2. "Add a 'daily sky': the solo round's seed comes from today's date, so everyone at an event climbs the same sky and the leaderboard is fair. Add a test that the same date gives the same seed."
3. "Add a short practice mode (20 seconds, no leaderboard) that starts when a player holds boost on the title screen. Add a booth test for it."

## Devpost fields

**Project name:** Updraft: Sky's the Limit

**Tagline:** A one-minute climbing game made for the booth: bounce through nine skies, clutch a save with your boost, and race a friend to cloud nine.

**Category:** Category 3, Event Mini Game.

**What it does**
Updraft is a fast arcade climber designed for a Cloud9 event booth. Each round lasts exactly one minute: you bounce up through nine skies, from morning blue to the aurora, steering left and right and saving yourself from falls with a limited boost. Storm clouds break, drifting clouds move, springs launch you, stars score, updrafts refill your boost and thunderclouds stun you. Reach 1,760 m and you hit cloud nine. Play solo against a ghost of the built-in bot, or let a second player join with one button and race on the same sky.

**Built for the booth**
- Every round is exactly 60 seconds, and a fall never ends the game, so the queue moves at a steady pace.
- Two inputs, steer and boost, learned in the three-second countdown. The skill is the last-moment "CLUTCH!" save.
- An attract mode where the bot plays on its own, big callouts readable from across a hall, and a second-screen leaderboard (`board.html`) that updates live.
- Today's top 10 with arcade initials, CSV export for prize draws, and a staff panel for round length, sound, event name and full screen.
- Keyboard, two gamepads or a touch screen. No install, no account, no data leaves the booth computer, and it works offline once loaded.

**How it was built**
Plain JavaScript modules and a canvas, with no dependencies and no build step, so it runs on any booth PC or tablet. The rules are a pure, deterministic simulation with a fixed 120 Hz step and a seeded random generator: both versus players get the same sky, and tests can play whole rounds. All art is drawn in code and all sound is synthesised with the Web Audio API, so there are no third-party assets and no Riot content. Tests check that every gap is jumpable, that the same seed replays the same round, that the bot climbs well enough for the attract mode, the leaderboard, and the full booth flow from attract mode to initials to a versus round. [Fill in which JetBrains tools did what, from JETBRAINS.md.]

**Methodology**
We started from the booth, not the game: a stranger walks up, has to understand it in three seconds, play for one minute, and leave a score worth coming back to beat, while the people in the queue enjoy watching. That set the rules: a fixed round, no game over, two inputs, a visible clutch moment, a same-sky versus mode, and an attract mode. The sky bands give a sense of progress you can see from the queue, and "cloud nine" gives a stretch goal that a strong player just reaches.

**Built with:** JavaScript, HTML5 Canvas, Web Audio API, Gamepad API, BroadcastChannel, Node test runner, [JetBrains tools you used].

**Bonus: AI-Powered Workflow Story:** link to `JETBRAINS.md` in the repository, once it records the Junie work.

## Video script (up to 3 minutes)

| Time | Picture | Words |
| --- | --- | --- |
| 0:00 | The attract mode: the bot climbing, "Press any button to play" | "This is Updraft, a one-minute climbing game built for a Cloud9 booth." |
| 0:10 | Press a button; countdown; play | "Two controls: steer and boost. Bounce up through nine skies. Every round is exactly sixty seconds, and falling never ends it, so the queue keeps moving." |
| 0:40 | A last-moment boost: "CLUTCH!" | "Your boost is limited. Saving a fall at the last moment is the skill everyone tries to master." |
| 1:00 | Sky changes; reach a new band | "Each band changes the sky, so people in the queue can see how high you are." |
| 1:20 | Results; type initials; side leaderboard; board.html on a second screen | "Top ten today get their initials on the board, on a second screen too, with a CSV export for prize draws." |
| 1:45 | Second player joins; split screen race | "A friend presses one button to join, and you race on the same sky." |
| 2:10 | WebStorm with Junie working on a task; the tests passing | "[What Junie did for this project.]" |
| 2:40 | The staff panel; touch controls on a tablet | "Keyboard, gamepads or touch, a staff panel, no install and no data leaving the booth. Sky's the limit." |
