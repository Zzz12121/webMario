# How to Build and Play

## Preview in Cocos Creator

1. Open `NewProject` with Cocos Creator `2.4.8`.
2. Open `assets/scenes/GameScene.fire`.
3. Click Preview / Run.
4. Click `START`, choose `WORLD 1-1`, then click `START GAME`.

## Build

1. Open Build Publish.
2. Use these settings:
   - Platform: `Web Mobile`
   - Game name: `WebMario`
   - Initial scene: `db://assets/scenes/GameScene.fire`
   - Build path: `./build`
3. Click Build.
4. Click Run, or serve the generated folder with an HTTP server.

Do not double-click `build/web-mobile/index.html` directly. Cocos web builds need an HTTP server.

## Local Web Build After Rebuild

From this project folder:

```bat
py -3 -m http.server 8080 --directory build\web-mobile
```

Then open `http://127.0.0.1:8080/`.

## Gameplay

- Move with `A` / `D` or left / right arrow.
- Jump, then press jump again in the air for a double jump.
- Use `ACCOUNT` on the menu to sign up, log in, or log out with Firebase email/password auth.
- Press `S` during gameplay to save progress to Firebase. Use `LOAD SAVE` on the menu or ready screen to restore it.
- Hit question blocks from below to spawn mushrooms, score coins, or a falling trap brick.
- Stomp Goombas from above; side contact, pipe plants, snapping monsters, and falling trap bricks hurt small Mario, but big Mario only powers down and blinks.
- Watch for green pipes: plant enemies pop out, open and close, then sink back down.
- Reach the flag to slide down the pole and clear the level.
- Open `LEADERBOARD` from the menu or result screen to see the cloud top 5 saved scores, with local scores as a fallback while Firebase loads.
