# Web Mario - Assignment 02

## Controls

- Move: `A` / `D` or left / right arrow
- Jump / double jump: `W`, up arrow, or space
- Confirm menu: click the buttons or press Enter
- Leaderboard: open from the main menu or from the result screen
- Goal: reach the flag before the timer reaches 0

## What Is Implemented

- Full game flow: menu, level select, ready screen, gameplay, game over, retry, and level clear.
- One complete side-scrolling level with parallax background, ground, platforms, pits, question blocks, enemies, pipe plants, stationary snapping monsters, mushroom power-up, coins, trap bricks, and finish flag.
- Player movement and collision: horizontal movement, jump, double jump, gravity, solid-platform collision, pit death, life count, invincibility, and safe pit respawn.
- Enemy interaction: Goombas patrol and animate; touching from the side hurts small Mario, powers down big Mario, and stomping from above defeats the enemy and awards score. Pipe plants emerge from pipes, open and close, then retract. Stationary snapping monsters animate their upper half opening like a mouth.
- Question blocks: hit from below, bounce, become used, animate with the original `items_10` to `items_13` frames while unused, and can spawn a moving mushroom, score coin, or falling trap brick.
- Power-up: collecting the mushroom keeps Mario's feet on the platform, makes Mario larger, blinks briefly, and adds score.
- Goal: touching the flag keeps the pole fixed while Mario and the flag cloth slide down before the level-clear sound.
- Animation: player idle/walk/jump frame switching, question-block frame cycling, Goomba walk/dead frames, pipe-plant emergence, and snapping monster mouth motion.
- Sound: looping BGM plus jump, hurt, stomp, coin, power-up, game-over, and level-clear effects.
- UI: life, score, timer, short gameplay messages, and a local top-5 leaderboard.
- Firebase bonus: Web build dynamically loads Firebase Auth and Firestore, supports email/password sign-up, login, logout, cloud leaderboard, and per-user cloud progress save/restore.

## Project Structure

- Main implementation: `assets/scripts/GameManager.ts`
- Clean entry scenes: `assets/scenes/GameScene.fire`, `assets/scenes/MenuScene.fire`, `assets/scenes/LevelScene.fire`
- Provided assets are loaded from `assets/resources`

The old controller scripts are intentionally left as empty compatibility components so Cocos keeps their `.meta` UUIDs but does not compile obsolete logic.

## Build Notes

- Cocos Creator version: `2.4.8`
- Build platform: `Web Mobile`
- Game name: `WebMario`
- Package name: `org.nthu.webmario`
- Initial scene: `db://assets/scenes/GameScene.fire`

This source project is the authoritative submission. Rebuild `build/web-mobile` from Cocos Creator before hosting or running a web build.

## Firebase Hosting

Firebase hosting uses `build/web-mobile` as the public folder after a successful Cocos build. The game keeps a local fallback leaderboard, and signed-in players also save scores and progress to Firestore.

This project is configured for the Firebase project `webmario-3bb13`.

1. Build the project in Cocos Creator to `build/web-mobile`.
2. From `NewProject`, run `firebase login`.
3. Run `firebase deploy`.

The included `firestore.rules` allows everyone to read the leaderboard, only signed-in users to write scores, and each signed-in user to read/write only their own progress save.
