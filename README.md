# QUIZ ARENA

Georgian-language multiplayer trivia starter app. One host controls a room; players join with a room code. Answers remain hidden until everyone has answered or the host reveals them. Correct answers automatically add the question's points.

## Run locally
1. Install Node.js 18 or newer.
2. Unzip this project.
3. In the project folder run:
   ```bash
   npm install
   npm start
   ```
4. Open http://localhost:3000

## Test with multiple devices on the same Wi-Fi
Find the computer's local network IP (for example `192.168.1.20`) and open `http://192.168.1.20:3000` on the other devices. Allow Node.js through the computer firewall if asked.

## Public internet
To let friends join from anywhere, deploy this Node.js app to a host that supports persistent WebSocket connections (for example Render, Railway, or a VPS). Use the generated public HTTPS address as the game link. Do not use a static-only hosting service.

## Important
- The host dashboard is private to the host connection and its secret host key is stored in that browser's local storage for the room.
- Keep the host browser/device available during the game.
- This is an MVP starter, not yet a production-hardened service. Before public launch, add persistent storage, stronger host authentication, reconnect/session recovery, rate limiting, moderation, and question-bank management.
- The initial sample question set is intentionally small. The host can add questions in the dashboard; they remain in memory until the server restarts.


## Updated board
Each topic now has its own vertical stack of five point values (10, 20, 30, 40, 50). The starter bank includes five topics with a question at every point level. Used questions are marked and cannot be selected again in the same room.
