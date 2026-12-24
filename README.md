# Playulik

A teacher builds a little island and hosts it. Students join by PIN, link, or QR code and play on their own screens. No accounts, database, 3D modeling tools, or cloud services are required.

## Start a class

Use Node.js 22 or newer. Run this from the checkout.

```sh
npm start
```

1. Open [localhost:3000](http://localhost:3000), choose **Create a game**, then **Preview** to try Multiplication Meadow.
2. Choose **Host game**. Project the lobby or copy its invitation. For a quick test, open the invitation in a second tab.
3. Students choose a nickname and character. Select **Start game** when everyone is ready.
4. Select **Reveal answer** to see the distribution and discuss the explanation. Continue to the next round or show final scores. **Play again** reuses the lobby.

For phones, use the same reachable network as the server. The server listens on all interfaces by default and prints candidate LAN URLs. If a VPN or virtual adapter produces the wrong QR address, open the correct LAN URL on the teacher device **before hosting**. A PIN works on the same Playulik server. Networks with device isolation may prevent classmates from connecting.

Set `PORT` to change the port. Set `HOST=127.0.0.1` for local-only testing.

## Build a lesson

| Editor area | What to try |
| --- | --- |
| Rounds | Add up to 30 rounds. Write a question, check the correct answer, and add feedback. Switch to **Make a number** for a physical puzzle. |
| Objects | Pick a piece under the island and tap a free tile. Drag to move. Select an object to change its size and what happens on contact. |
| Draw | Paint an 8 × 8 top view, tap again to erase, and adjust height. The renderer stacks shaded copies of the pixels. A drawing can be a wall, spring, portal, number pad, or any other behavior. |
| Physics | Set speed, gravity, jump, grip, horizontal wind and bounce. Try the Moon and Ice presets. Set points, a timer, or require walking to answers. Zero seconds gives the teacher control of the reveal. |
| Game menu | Start blank, reload the starter, or download and reopen a JSON game. One draft autosaves per browser origin. Export a copy before switching computers or clearing browser data. |

**Try a gravity experiment.** Draw a feather and set **When touched → Change physics → Gravity** to 9. Place a crate and try jumping over it before and after collecting the feather. Set a second object to restore gravity to 24. Each player gets their own changes, which reset with the round.

**Try the number puzzle.** In round two, walk onto +3, step away, return to +3, and visit ×2. The display shows the last operation and current total. Walk to the flag with 12. Change the target and the operator on either pad to make a different puzzle. The editor checks whether a number is possible in up to 64 steps, with intermediate values from −9999 to 9999. Preview the path yourself since obstacles and movement settings can still block a route.

## Controls

Tap or drag on the island, or move with the arrow keys or WASD. Jump with Space or the Jump button. Moving to a star locks in that answer. By default, students can also tap an answer or use keys 1–4. Long answers use letter labels on the island. Number pads appear during number rounds. All rounds share the same island.

## Implementation and limits

- The browser runs a fixed-step 120 Hz simulation. Canvas draws the island, cached sprite stacks, animated characters and shadows in depth order. Objects use a circular footprint and solid blocks have vertical collision. The art is procedural and does not require external asset downloads.
- A single Node process serves the app and keeps rooms in memory. Up to 60 players can join a room. The server controls rounds, deadlines, one answer per player and scoring. Polling runs roughly once per second. The server checks the sequence of number operations. Movement runs locally and is not verified by the server.
- A room shares timing and scores. Students each have their own copy of the puzzle. Refreshing the same tab preserves the room identity and locked answers. Unsubmitted movement resets. Closing a room, restarting the server or two hours without host requests removes the room. Results are temporary.
- Intended for trusted classroom networks. Use nicknames. Anyone who can reach the server can create a room. Anyone with a PIN can join an active room. There is no public deployment, authentication, persistent roster, or anti-cheat service.

## Tests

```sh
npm test
```

The built-in Node test runner covers physics, arithmetic, validation, QR encoding and real HTTP clients. An optional browser check exercises the editor and a complete teacher and two-student session. With Playwright available, run `node checks/browser.cjs`. Set `CHROME_PATH` to use an installed Chromium browser.

## Design references

The classroom flow draws on [Kahoot](https://support.kahoot.com/hc/en-us/articles/360039422694-How-to-host-a-live-kahoot) and [Blooket](https://help.blooket.com/hc/en-us/articles/15985153979415-How-to-Join-a-Blooket-Game). [Wordwall](https://content.wordwall.net/hc/en-gb/articles/360015881938--How-to-create-a-Maze-Chase-activity) and [Gimkit Creative](https://help.gimkit.com/en/article/gimkit-creative-faq-plw9la/) informed movement and object editing. [ply2d](https://github.com/danielwh2/ply2d) informed the sprite stacking technique. Playulik implements its own renderer and game logic.

The bundled Lilita One and Nunito fonts are distributed under the SIL Open Font License. See [Lilita One](public/fonts/Lilita-OFL.txt) and [Nunito](public/fonts/Nunito-OFL.txt).
