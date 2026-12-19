# v2.10.0 — იხილე GUIDE.md. ქვემოთ ძველი ვერსიების ჩანაწერებია.

# QUIZ ARENA v2.8

## v2.8 additions
- Host Control Center: end match, restart match, pause/resume, skip/reveal current question, change timer, kick players, adjust scores, and close room. All host actions are checked on the server against the room host socket.
- Every match randomly selects 10 of the 28 question categories. Random Question draws from the selected categories only.
- A synchronized 5-second category reveal appears before each question; the answer timer starts only after the question appears.
- Combo scoring: 3 consecutive correct answers award a 1.5x multiplier; 5+ award 2x.
- Mystery round: 20% chance per question; correct answers earn +50 points and +10 coins.
- Daily reward: +25 coins once per calendar day per local player identity.
- Achievements: first game, first win, top-three finish, 3-answer combo, and 500 points.
- Victory Ceremony shows final placements and coin prizes (100 / 70 / 50). Ties are broken by cumulative answer speed.
- Existing profiles, inventory, Shop, Power-ups and player coin persistence are retained.

## Run locally
1. Install Node.js (LTS).
2. Extract this folder.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

Player account persistence is stored in `data/players.json` on the server. Back up this file if you need to preserve player coins, inventory and achievements.

---

# QUIZ ARENA — განახლებული ვერსია

ქართული მრავალმოთამაშიანი ვიქტორინის თამაში. წამყვანი ქმნის ოთახს, მოთამაშეები უერთდებიან კოდით, პასუხები დამალულია გახსნამდე, ხოლო სწორი პასუხები ავტომატურად აძლევს ქულებს.

## რა დაემატა
- 28 კატეგორია და 140 კითხვა — თითო კატეგორიაში 10, 20, 30, 40 და 50 ქულის დონეები.
- განახლებული მუქი ლურჯი/იისფერი დიზაინი, ადაპტირებული მობილურისთვის.
- მოთამაშის პროფილი: სახელი, ემოჯი-ავატარი ან ფოტოს ატვირთვა. პროფილი ინახება მოთამაშის ბრაუზერში.
- წამყვანის ოთახის აღდგენა იმავე ბრაუზერში გვერდის განახლების შემდეგ.
- გამოყენებული კითხვების ხელახლა არჩევა სერვერზეც იბლოკება.
- წამყვანს შეუძლია საკუთარი კითხვების დამატებაც.

## ლოკალურად გაშვება
1. დააინსტალირე Node.js 18 ან უფრო ახალი.
2. გახსენი ტერმინალი პროექტის მთავარ საქაღალდეში.
3. გაუშვი `npm install`.
4. გაუშვი `npm start`.
5. გახსენი `http://localhost:3000`.

## GitHub / Render განახლება
ატვირთე პროექტის ფაილები GitHub-ის იმავე რეპოზიტორიაში, შეინარჩუნე საქაღალდე `public` და დაამატე `questionBank.js` პროექტის მთავარ საქაღალდეში. Render-ზე ავტომატური deploy დაიწყება GitHub-ში ცვლილებების push-ის შემდეგ.

## მნიშვნელოვანი შენიშვნები
- ოთახები, ქულები და დამატებული კითხვები ამ ვერსიაშიც მეხსიერებაში ინახება და სერვერის გადატვირთვისას იშლება.
- პროფილის სახელი და ავატარი ინახება კონკრეტული მოთამაშის ბრაუზერში; ეს ჯერ არ არის ანგარიშებზე დაფუძნებული გლობალური პროფილი.
- ატვირთული პროფილის ფოტო 500 KB-მდე უნდა იყოს.
- Render Free სერვისი უმოქმედობისას შეიძლება დაიძინოს.
- საჯარო გაშვებამდე სასურველია მონაცემთა ბაზა, ხელახლა დაკავშირების მექანიზმი, rate limiting და მოდერაცია.


## New features
- 168 questions across 28 categories, including 28 extra challenging questions available through random selection.
- Host can choose a 10, 15, 20, 30, 45, or 60 second timer for each question.
- The server reveals the correct answer automatically when the timer expires; the host can reveal earlier.
- Host can choose a random unused question from the entire question bank.

## Power-ups (new)
Each player can use each power-up once per room/game:
- **50/50** removes two incorrect choices for that player only.
- **Double Points** doubles the points earned on the current question only.
- **Shield** blocks the next Steal Points attempt against that player.
- **Steal Points** transfers 10 points from the current highest-scoring eligible opponent; a Shield blocks it.
Power-up use and score changes are validated by the server.


## Version 2.3.0

- Added a live leaderboard to the player screen so every player can see all opponents' scores while playing.
- Leaderboard updates from the server's existing room state broadcasts after joins, answers, score awards, and Steal Points actions.
- Highlights the current player and displays shared rank positions when scores are tied.
- Preserves the host leaderboard, question board, random question selection, custom questions, timer, and existing power-ups.

Run with `npm install` then `npm start`; open `http://localhost:3000`.


## Version 2.4.0 — Dark Cinematic Edition

- Refreshed the interface with a cinematic dark palette, layered lighting, glass-like panels, and subtle grid texture.
- Added polished hover states and entrance transitions for the main menu, room panels, category board, and controls.
- Added answer-selection feedback, stronger correct-answer celebration, and reduced-motion accessibility support.
- Preserves multiplayer rooms, live leaderboard, timers, question bank, custom questions, profiles, and power-ups.


## Version 2.6.0 — Player Wallet Foundation

- Added a persistent player identity stored in the player's browser.
- Added a server-side player wallet with a coin balance and inventory slots for all four existing power-ups.
- Player account data is stored in `data/players.json` and survives ordinary server restarts when the server's filesystem is persistent.
- Added the coin balance to the player HUD. Arena rewards and shop purchases are the next implementation stages; new profiles start with 0 coins.

**Hosting note:** On hosting platforms with ephemeral filesystems, attach persistent storage for the `data` directory or move this data to a database before relying on permanent balances. Clearing browser storage or switching devices currently creates a new local player identity; account login/cloud identity is a later upgrade.


## v2.7 — Shop and inventory
- Added a player shop with server-validated purchases: 50/50 (30 coins), Double Points (50), Shield (40), and Steal Points (60).
- Purchased power-ups are stored in the player's persistent inventory and can be used in normal rooms; the inventory model is shared with the planned Arena mode.
- Power-up activations consume one inventory item only after a valid activation. An unsuccessful Steal attempt caused by no eligible target or an active Shield does not consume the item.
- Each power-up type can be used once per question; purchased stock can be used again in later questions.
- Player coin and inventory data is stored in `data/players.json`. For hosted deployments, use persistent storage or a database; local browser identity is not yet a cross-device login.


## v2.9 დამატებები
- პროფილის მართვა და Shop ხელმისაწვდომია მთავარ გვერდზე, ოთახში შესვლის გარეშე.
- Shop-ის შეძენები სერვერზე მოწმდება და ანგარიშის მონეტები/ინვენტარი ინახება. თამაშის დროს არსებული Shop-იც შენარჩუნებულია.
- კითხვის 5-წამიანი თემის გამოცხადების ეკრანზე ჩანს თემასთან ერთად მისი ქულაც.


### v2.9.1 bug fixes
- Answer choices are shuffled server-side for every question start, while the correct-answer marker moves with the correct text.
- Profile avatar selection is now a visible grid of 24 distinct emoji avatars instead of a dropdown.

## Ranked foundation (v2.9.2)
- Added persistent Ranked account fields: RP, wins, and losses.
- Added league calculation: Bronze (below 500), Silver (500+), Gold (1000+), Platinum (1500+), Diamond (2000+), Legend (2500+).
- Added the home-page Ranked panel and 5 completed normal-game unlock progress.
- Negative RP is supported; the Bronze league remains the lowest league.
- This is the account/profile foundation only. Ranked matchmaking, 1v1 match flow, season processing, rewards, history, and spectating are subsequent implementation stages.

## QUIZ ARENA Admin Panel (v2.9.3)
- Admin dashboard is available at `/admin`.
- On the first server start without an Owner account, the server prints a one-time Owner setup key in its console. Open `/admin` and use that key to create the Owner username and password.
- Owner passwords are stored as salted scrypt hashes; admin sessions use HttpOnly, SameSite=Strict cookies and expire after 8 hours.
- Owner can add/remove administrator accounts and assign section permissions (players, Ranked, questions, shop, seasons, announcements, admins). The Owner account cannot be removed by another admin.
- The initial dashboard includes account/game statistics and a read-only player list. Individual management actions for players, Ranked, questions, shop, seasons and announcements will be added in later stages.
- Admin account data is stored separately in `data/admins.json`; player data and existing game modes are kept separate.
- For production hosting, use HTTPS and set `NODE_ENV=production` so the admin session cookie is marked Secure. Keep server logs and `data/admins.json` private.


## Google player sign-in (v2.9.4)

Players can sign in with Google. The server verifies the Google ID token signature and claims, then issues a signed, HttpOnly first-party session cookie. Player accounts are keyed by the stable Google subject identifier, so the same Google account restores the same QUIZ ARENA profile on another device.

1. Create an OAuth client in Google Cloud Console. Choose **Web application**.
2. Add your local origin (for example `http://localhost:3000`) to **Authorized JavaScript origins**. Add your production HTTPS origin before launch.
3. Copy the OAuth Client ID into the root `.env` file as `GOOGLE_CLIENT_ID=...`. Never expose a Client Secret in browser code; this Sign in with Google ID-token flow does not require one.
4. Run `npm install`, then `npm start`.
5. Open `http://localhost:3000`, then sign in with Google.

The server creates `data/player-session-secret` automatically. Keep the `data` folder private and persistent between deployments; it contains player accounts and the signing secret. Use HTTPS in production. The Google Identity Services script is loaded directly from Google.

Google sign-in follows the current Google Identity Services flow. The server validates the ID token signature and claims before creating a session.
