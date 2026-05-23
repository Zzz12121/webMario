const { ccclass } = cc._decorator;

type GameState = "menu" | "level" | "ready" | "playing" | "sliding" | "gameover" | "clear" | "leaderboard";

interface Solid {
    node: cc.Node;
    x: number;
    y: number;
    width: number;
    height: number;
    question?: boolean;
    questionType?: "mushroom" | "coin" | "trap";
    used?: boolean;
    label?: cc.Label;
    questionSprite?: cc.Sprite;
}

interface Enemy {
    node: cc.Node;
    sprite: cc.Sprite | null;
    x: number;
    y: number;
    width: number;
    height: number;
    left: number;
    right: number;
    speed: number;
    dir: number;
    alive: boolean;
    deadTimer: number;
}

interface Mushroom {
    node: cc.Node;
    sprite: cc.Sprite | null;
    x: number;
    y: number;
    width: number;
    height: number;
    vx: number;
    vy: number;
    alive: boolean;
}

interface TrapItem {
    node: cc.Node;
    x: number;
    y: number;
    width: number;
    height: number;
    vy: number;
    armed: boolean;
    alive: boolean;
}

interface PlantEnemy {
    node: cc.Node;
    mouthSprite: cc.Sprite | null;
    stemNode: cc.Node;
    x: number;
    pipeTopY: number;
    width: number;
    height: number;
    timer: number;
    emerge: number;
    active: boolean;
}

interface FrogEnemy {
    node: cc.Node;
    upperNode: cc.Node;
    mouthGap: cc.Node;
    x: number;
    y: number;
    width: number;
    height: number;
    timer: number;
}

interface LeaderboardEntry {
    score: number;
    time: number;
    result: string;
    date: string;
    email?: string;
}

@ccclass
export default class GameManager extends cc.Component {
    private readonly screenWidth: number = 960;
    private readonly screenHeight: number = 540;
    private readonly levelWidth: number = 3400;
    private readonly gravity: number = -2100;
    private readonly leaderboardKey: string = "webMarioLeaderboard";
    private readonly maxJumps: number = 2;
    private readonly firebaseConfig: any = {
        apiKey: "AIzaSyA0XXdz8TjT-OS1M3gKmvjO4kwkjcoU8LU",
        authDomain: "webmario-3bb13.firebaseapp.com",
        projectId: "webmario-3bb13",
        storageBucket: "webmario-3bb13.firebasestorage.app",
        messagingSenderId: "1075289151944",
        appId: "1:1075289151944:web:2bcb6043247fd64e3c48fd"
    };

    private state: GameState = "menu";
    private cameraX: number = 0;
    private animationTime: number = 0;
    private flagSlideTargetY: number = -161;
    private flagSlideTimer: number = 0;
    private flagClothNode: cc.Node = null;

    private bgLayer: cc.Node = null;
    private worldLayer: cc.Node = null;
    private uiLayer: cc.Node = null;
    private overlayLayer: cc.Node = null;

    private lifeLabel: cc.Label = null;
    private scoreLabel: cc.Label = null;
    private timerLabel: cc.Label = null;
    private messageLabel: cc.Label = null;

    private solids: Solid[] = [];
    private enemies: Enemy[] = [];
    private mushrooms: Mushroom[] = [];
    private traps: TrapItem[] = [];
    private plants: PlantEnemy[] = [];
    private frogs: FrogEnemy[] = [];

    private playerNode: cc.Node = null;
    private playerSprite: cc.Sprite = null;
    private playerFallback: cc.Graphics = null;
    private playerX: number = 130;
    private playerY: number = -150;
    private playerPrevY: number = -150;
    private playerVX: number = 0;
    private playerVY: number = 0;
    private playerWidth: number = 34;
    private playerHeight: number = 50;
    private playerDir: number = 1;
    private grounded: boolean = false;
    private jumpCount: number = 0;
    private invincible: number = 0;
    private poweredUp: boolean = false;
    private respawning: boolean = false;

    private leftDown: boolean = false;
    private rightDown: boolean = false;
    private jumpQueued: boolean = false;

    private lives: number = 3;
    private score: number = 0;
    private timer: number = 240;

    private playerIdle: cc.SpriteFrame = null;
    private playerJump: cc.SpriteFrame = null;
    private playerWalk: cc.SpriteFrame[] = [];
    private enemyWalk: cc.SpriteFrame[] = [];
    private enemyDead: cc.SpriteFrame = null;
    private questionFrames: cc.SpriteFrame[] = [];
    private mushroomFrame: cc.SpriteFrame = null;
    private trapFrame: cc.SpriteFrame = null;
    private plantMouthFrames: cc.SpriteFrame[] = [];
    private plantStemFrame: cc.SpriteFrame = null;
    private frogFrame: cc.SpriteFrame = null;
    private flagFrame: cc.SpriteFrame = null;
    private menuFrame: cc.SpriteFrame = null;

    private bgm: cc.AudioClip = null;
    private jumpSfx: cc.AudioClip = null;
    private loseLifeSfx: cc.AudioClip = null;
    private stompSfx: cc.AudioClip = null;
    private coinSfx: cc.AudioClip = null;
    private powerUpSfx: cc.AudioClip = null;
    private powerDownSfx: cc.AudioClip = null;
    private gameOverSfx: cc.AudioClip = null;
    private clearSfx: cc.AudioClip = null;

    private firebaseNamespace: any = null;
    private firebaseAuth: any = null;
    private firebaseDb: any = null;
    private firebaseReady: boolean = false;
    private firebaseLoading: boolean = false;
    private currentUser: any = null;
    private progressSaveCooldown: number = 0;

    onLoad() {
        cc.director.getPhysicsManager().enabled = false;
        cc.director.getCollisionManager().enabled = false;

        this.node.setContentSize(this.screenWidth, this.screenHeight);
        this.createRootLayers();
        this.loadAssets();
        this.loadFirebaseSdk();
        this.bindKeyboard();
        this.showMenu();
    }

    onDestroy() {
        cc.systemEvent.off(cc.SystemEvent.EventType.KEY_DOWN, this.onKeyDown, this);
        cc.systemEvent.off(cc.SystemEvent.EventType.KEY_UP, this.onKeyUp, this);
    }

    update(dt: number) {
        this.animationTime += dt;

        if (this.state === "sliding") {
            this.updateFlagSlide(dt);
            this.updateCamera();
            this.animateSprites();
            return;
        }

        if (this.state !== "playing") {
            this.animateSprites();
            return;
        }

        this.timer -= dt;
        this.progressSaveCooldown += dt;
        if (this.progressSaveCooldown >= 12) {
            this.progressSaveCooldown = 0;
            this.saveProgress(true);
        }

        if (this.timer <= 0) {
            this.timer = 0;
            this.showGameOver();
            return;
        }

        this.updatePlayer(dt);
        this.updateEnemies(dt);
        this.updatePlants(dt);
        this.updateFrogs(dt);
        this.updateMushrooms(dt);
        this.updateTraps(dt);
        this.checkEnemyHits();
        this.checkPlantHits();
        this.checkFrogHits();
        this.checkMushroomPickup();
        this.checkGoal();
        this.updateCamera();
        this.animateSprites();
        this.updateHud();
    }

    private createRootLayers() {
        this.node.removeAllChildren();

        this.bgLayer = new cc.Node("BackgroundLayer");
        this.bgLayer.parent = this.node;

        this.worldLayer = new cc.Node("WorldLayer");
        this.worldLayer.parent = this.node;
        this.worldLayer.setPosition(-480, 0);

        this.uiLayer = new cc.Node("UILayer");
        this.uiLayer.parent = this.node;

        this.overlayLayer = new cc.Node("OverlayLayer");
        this.overlayLayer.parent = this.node;

        this.drawBackground();
        this.createHud();
    }

    private loadAssets() {
        this.loadSpriteFrame("pictures/menu_bg", (frame) => {
            this.menuFrame = frame;
            this.drawBackground();
        });
        this.loadSpriteFrame("pictures/flag", (frame) => {
            this.flagFrame = frame;
            this.refreshFlagSprite();
        });

        cc.resources.load("player/mario_small", cc.SpriteAtlas, (err, atlas: cc.SpriteAtlas) => {
            if (err || !atlas) return;
            this.playerIdle = this.pickFrame(atlas, ["mario_small_0.png", "mario_small_0"]);
            this.playerJump = this.pickFrame(atlas, ["mario_small_5.png", "mario_small_5", "mario_small_15.png"]);
            this.playerWalk = [
                this.pickFrame(atlas, ["mario_small_0.png", "mario_small_0"]),
                this.pickFrame(atlas, ["mario_small_1.png", "mario_small_1"]),
                this.pickFrame(atlas, ["mario_small_2.png", "mario_small_2"]),
                this.pickFrame(atlas, ["mario_small_3.png", "mario_small_3"])
            ].filter((frame) => !!frame);
            this.animateSprites();
        });

        cc.resources.load("enemies/Goomba", cc.SpriteAtlas, (err, atlas: cc.SpriteAtlas) => {
            if (err || !atlas) return;
            this.enemyWalk = [
                this.pickFrame(atlas, ["Goomba_0.png", "Goomba_0"]),
                this.pickFrame(atlas, ["Goomba_1.png", "Goomba_1"]),
                this.pickFrame(atlas, ["Goomba_2.png", "Goomba_2"])
            ].filter((frame) => !!frame);
            this.enemyDead = this.pickFrame(atlas, ["Goomba_4.png", "Goomba_4", "Goomba_3.png"]);
            this.animateSprites();
        });

        cc.resources.load("effects_UI_tiles/items", cc.SpriteAtlas, (err, atlas: cc.SpriteAtlas) => {
            if (err || !atlas) return;
            this.questionFrames = [
                this.pickFrame(atlas, ["items_10.png", "items_10"]),
                this.pickFrame(atlas, ["items_11.png", "items_11"]),
                this.pickFrame(atlas, ["items_12.png", "items_12"]),
                this.pickFrame(atlas, ["items_13.png", "items_13"])
            ].filter((frame) => !!frame);
            this.mushroomFrame = this.pickFrame(atlas, ["items_46.png", "items_46"]);
            this.trapFrame = this.pickFrame(atlas, ["items_0.png", "items_0", "items_10.png", "items_10"]);
            this.plantMouthFrames = [
                this.pickFrame(atlas, ["items_25.png", "items_25"]),
                this.pickFrame(atlas, ["items_26.png", "items_26"])
            ].filter((frame) => !!frame);
            this.plantStemFrame = this.pickFrame(atlas, ["items_33.png", "items_33"]);
            this.frogFrame = this.pickFrame(atlas, ["items_64.png", "items_64"]);
            this.animateSprites();
        });

        this.loadAudio("audio/bgm_1", (clip) => {
            this.bgm = clip;
            this.playBgm();
        });
        this.loadAudio("audio/jump", (clip) => this.jumpSfx = clip);
        this.loadAudio("audio/loseOneLife", (clip) => this.loseLifeSfx = clip);
        this.loadAudio("audio/stomp", (clip) => this.stompSfx = clip);
        this.loadAudio("audio/coin", (clip) => this.coinSfx = clip);
        this.loadAudio("audio/PowerUp", (clip) => this.powerUpSfx = clip);
        this.loadAudio("audio/powerDown", (clip) => this.powerDownSfx = clip);
        this.loadAudio("audio/Game Over", (clip) => this.gameOverSfx = clip);
        this.loadAudio("audio/levelClear", (clip) => this.clearSfx = clip);
    }

    private loadSpriteFrame(path: string, done: (frame: cc.SpriteFrame) => void) {
        cc.resources.load(path, cc.SpriteFrame, (err, frame: cc.SpriteFrame) => {
            if (!err && frame) done(frame);
        });
    }

    private loadAudio(path: string, done: (clip: cc.AudioClip) => void) {
        cc.resources.load(path, cc.AudioClip, (err, clip: cc.AudioClip) => {
            if (!err && clip) done(clip);
        });
    }

    private pickFrame(atlas: cc.SpriteAtlas, names: string[]): cc.SpriteFrame {
        for (let i = 0; i < names.length; i++) {
            const direct = atlas.getSpriteFrame(names[i]);
            if (direct) return direct;
            const withoutExt = names[i].replace(".png", "");
            const loose = atlas.getSpriteFrame(withoutExt);
            if (loose) return loose;
        }

        const frames = atlas.getSpriteFrames();
        for (let i = 0; i < frames.length; i++) {
            for (let j = 0; j < names.length; j++) {
                if (frames[i].name === names[j] || frames[i].name === names[j].replace(".png", "")) {
                    return frames[i];
                }
            }
        }

        return null;
    }

    private loadFirebaseSdk() {
        if (this.firebaseReady || this.firebaseLoading) return;
        if (typeof window === "undefined" || typeof document === "undefined") return;

        const win: any = window as any;
        if (win.firebase && win.firebase.auth && win.firebase.firestore) {
            this.initializeFirebase(win.firebase);
            return;
        }

        this.firebaseLoading = true;
        const base = "https://www.gstatic.com/firebasejs/10.12.5/";
        this.loadExternalScript(base + "firebase-app-compat.js", () => {
            this.loadExternalScript(base + "firebase-auth-compat.js", () => {
                this.loadExternalScript(base + "firebase-firestore-compat.js", () => {
                    this.firebaseLoading = false;
                    this.initializeFirebase((window as any).firebase);
                });
            });
        });
    }

    private loadExternalScript(src: string, done: () => void) {
        const existing = document.querySelector("script[src=\"" + src + "\"]");
        if (existing) {
            done();
            return;
        }

        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.onload = done;
        script.onerror = () => {
            this.firebaseLoading = false;
            this.setMessage("Firebase SDK failed to load");
        };
        document.head.appendChild(script);
    }

    private initializeFirebase(firebaseApi: any) {
        if (!firebaseApi || this.firebaseReady) return;

        try {
            if (!firebaseApi.apps || firebaseApi.apps.length === 0) {
                firebaseApi.initializeApp(this.firebaseConfig);
            }

            this.firebaseNamespace = firebaseApi;
            this.firebaseAuth = firebaseApi.auth();
            this.firebaseDb = firebaseApi.firestore();
            this.firebaseReady = true;

            this.firebaseAuth.onAuthStateChanged((user: any) => {
                this.currentUser = user;
                this.setMessage(user ? "LOGIN: " + this.shortEmail(user.email) : "GUEST MODE");
                if (this.state === "menu") this.showMenu();
                if (this.state === "leaderboard") this.showLeaderboard();
            });
        } catch (e) {
            this.firebaseReady = false;
            this.setMessage("Firebase init failed");
            cc.warn("Firebase init failed", e);
        }
    }

    private bindKeyboard() {
        cc.systemEvent.on(cc.SystemEvent.EventType.KEY_DOWN, this.onKeyDown, this);
        cc.systemEvent.on(cc.SystemEvent.EventType.KEY_UP, this.onKeyUp, this);
    }

    private onKeyDown(event: cc.Event.EventKeyboard) {
        switch (event.keyCode) {
            case cc.macro.KEY.left:
            case cc.macro.KEY.a:
                this.leftDown = true;
                break;
            case cc.macro.KEY.right:
            case cc.macro.KEY.d:
                this.rightDown = true;
                break;
            case cc.macro.KEY.up:
            case cc.macro.KEY.w:
            case cc.macro.KEY.space:
                this.jumpQueued = true;
                break;
            case cc.macro.KEY.s:
                if (this.state === "playing") this.saveProgress();
                break;
            case cc.macro.KEY.l:
                if (this.state === "menu" || this.state === "level" || this.state === "ready") this.restoreProgress();
                break;
            case cc.macro.KEY.enter:
                this.advanceByKeyboard();
                break;
        }
    }

    private onKeyUp(event: cc.Event.EventKeyboard) {
        switch (event.keyCode) {
            case cc.macro.KEY.left:
            case cc.macro.KEY.a:
                this.leftDown = false;
                break;
            case cc.macro.KEY.right:
            case cc.macro.KEY.d:
                this.rightDown = false;
                break;
            case cc.macro.KEY.up:
            case cc.macro.KEY.w:
            case cc.macro.KEY.space:
                this.jumpQueued = false;
                break;
        }
    }

    private advanceByKeyboard() {
        if (this.state === "menu") this.showLevelSelect();
        else if (this.state === "level") this.prepareLevel();
        else if (this.state === "ready") this.beginPlay();
        else if (this.state === "gameover" || this.state === "clear" || this.state === "leaderboard") this.showMenu();
    }

    private drawBackground() {
        if (!this.bgLayer) return;
        this.bgLayer.removeAllChildren();

        const sky = this.makeRect("Sky", 0, 0, 4400, 540, cc.color(108, 190, 255), null, this.bgLayer);
        sky.setPosition(1720, 0);

        for (let i = 0; i < 8; i++) {
            const cloud = this.makeCloud("Cloud_" + i, 160 + i * 520, 120 + (i % 3) * 50);
            cloud.parent = this.bgLayer;
        }

        for (let i = 0; i < 9; i++) {
            const hill = this.makeHill("Hill_" + i, 180 + i * 420, -185, 260 + (i % 2) * 80, 120);
            hill.parent = this.bgLayer;
        }

        if (this.menuFrame) {
            for (let i = 0; i < 5; i++) {
                const picture = new cc.Node("MenuBackgroundTile_" + i);
                picture.parent = this.bgLayer;
                picture.setPosition(180 + i * 760, -35);
                picture.setScale(2.4, 2.4);
                const sprite = picture.addComponent(cc.Sprite);
                sprite.spriteFrame = this.menuFrame;
                picture.opacity = 95;
            }
        }
    }

    private makeCloud(name: string, x: number, y: number): cc.Node {
        const node = new cc.Node(name);
        node.setPosition(x, y);
        const g = node.addComponent(cc.Graphics);
        g.fillColor = cc.color(255, 255, 255, 220);
        g.circle(-36, 0, 26);
        g.circle(-8, 14, 34);
        g.circle(30, 0, 28);
        g.rect(-58, -18, 116, 30);
        g.fill();
        return node;
    }

    private makeHill(name: string, x: number, y: number, w: number, h: number): cc.Node {
        const node = new cc.Node(name);
        node.setPosition(x, y);
        const g = node.addComponent(cc.Graphics);
        g.fillColor = cc.color(62, 190, 80);
        g.ellipse(0, 0, w / 2, h / 2);
        g.fill();
        g.strokeColor = cc.color(40, 130, 55);
        g.lineWidth = 4;
        g.ellipse(0, 0, w / 2, h / 2);
        g.stroke();
        return node;
    }

    private createHud() {
        this.uiLayer.removeAllChildren();
        this.lifeLabel = this.makeLabel("LifeLabel", "LIFE x 3", -390, 235, 24, cc.Color.WHITE, this.uiLayer);
        this.scoreLabel = this.makeLabel("ScoreLabel", "SCORE 0", -30, 235, 24, cc.Color.WHITE, this.uiLayer);
        this.timerLabel = this.makeLabel("TimerLabel", "TIME 240", 350, 235, 24, cc.Color.WHITE, this.uiLayer);
        this.messageLabel = this.makeLabel("MessageLabel", "", 0, 198, 18, cc.color(255, 235, 120), this.uiLayer);
        this.updateHud();
    }

    private showMenu() {
        this.state = "menu";
        cc.audioEngine.stopAllEffects();
        this.playBgm();
        this.clearWorld();
        this.uiLayer.active = false;
        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();

        this.makeOverlayPanel("WEB MARIO", "WORLD 1-1 | " + this.firebaseStatusText(), [
            { text: "START", action: () => this.showLevelSelect() },
            { text: "LEADERBOARD", action: () => this.showLeaderboard() },
            { text: "ACCOUNT", action: () => this.showAccountPanel() },
            { text: "LOAD SAVE", action: () => this.restoreProgress() }
        ]);
    }

    private showAccountPanel(notice?: string) {
        this.state = "menu";
        this.uiLayer.active = false;
        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();

        const status = notice || this.firebaseStatusText();
        this.makeOverlayPanel("ACCOUNT", status, [
            { text: "SIGN UP", action: () => this.signUp() },
            { text: "LOGIN", action: () => this.login() },
            { text: "LOGOUT", action: () => this.logout() },
            { text: "BACK", action: () => this.showMenu() }
        ]);
    }

    private showLevelSelect() {
        this.state = "level";
        this.uiLayer.active = false;
        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();

        this.makeOverlayPanel("SELECT LEVEL", "WORLD 1-1", [
            { text: "WORLD 1-1", action: () => this.prepareLevel() },
            { text: "BACK", action: () => this.showMenu() }
        ]);
    }

    private prepareLevel() {
        this.state = "ready";
        this.resetStats();
        this.buildLevel();
        this.updateHud();
        this.uiLayer.active = true;
        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();

        this.makeOverlayPanel("WORLD 1-1", "GET READY", [
            { text: "START GAME", action: () => this.beginPlay() },
            { text: "LOAD SAVE", action: () => this.restoreProgress() },
            { text: "MENU", action: () => this.showMenu() }
        ]);
    }

    private beginPlay() {
        this.state = "playing";
        this.overlayLayer.removeAllChildren();
        this.overlayLayer.active = false;
        this.uiLayer.active = true;
        this.messageLabel.string = "Reach the flag!";

        this.playBgm();
    }

    private showGameOver() {
        if (this.state === "gameover") return;
        this.state = "gameover";
        cc.audioEngine.stopMusic();
        if (this.gameOverSfx) cc.audioEngine.playEffect(this.gameOverSfx, false);
        this.saveLeaderboard("GAME OVER");

        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();
        this.makeOverlayPanel("GAME OVER", "Final score: " + this.score.toString(), [
            { text: "RETRY", action: () => this.prepareLevel() },
            { text: "MENU", action: () => this.showMenu() },
            { text: "LEADERBOARD", action: () => this.showLeaderboard() }
        ]);
    }

    private showClear() {
        if (this.state === "clear") return;
        this.state = "clear";
        this.score += Math.ceil(this.timer) * 2;
        this.updateHud();
        this.saveLeaderboard("CLEAR");
        cc.audioEngine.stopMusic();
        if (this.clearSfx) cc.audioEngine.playEffect(this.clearSfx, false);

        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();
        this.makeOverlayPanel("LEVEL CLEAR!", "Score with time bonus: " + this.score.toString(), [
            { text: "PLAY AGAIN", action: () => this.prepareLevel() },
            { text: "MENU", action: () => this.showMenu() },
            { text: "LEADERBOARD", action: () => this.showLeaderboard() }
        ]);
    }

    private showLeaderboard() {
        this.state = "leaderboard";
        cc.audioEngine.stopAllEffects();
        this.playBgm();
        this.uiLayer.active = false;
        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();

        this.makeRect("OverlayShade", 0, 0, 960, 540, cc.color(0, 0, 0, 135), null, this.overlayLayer);
        const panel = this.makeRect("LeaderboardPanel", 0, 0, 620, 400, cc.color(38, 66, 114, 235), cc.color(255, 255, 255), this.overlayLayer);
        panel.opacity = 248;

        this.makeLabel("LeaderboardTitle", "LEADERBOARD", 0, 150, 48, cc.color(255, 230, 92), this.overlayLayer);

        const entries = this.loadLeaderboard();
        this.drawLeaderboardRows(entries, this.firebaseReady ? "LOADING CLOUD SCORES..." : "LOCAL SCORES");
        this.makeButton("BACK", 0, -150, () => this.showMenu(), this.overlayLayer);
        this.loadFirebaseLeaderboard((cloudEntries) => {
            if (this.state !== "leaderboard") return;
            this.overlayLayer.removeAllChildren();
            this.makeRect("OverlayShade", 0, 0, 960, 540, cc.color(0, 0, 0, 135), null, this.overlayLayer);
            const cloudPanel = this.makeRect("LeaderboardPanel", 0, 0, 680, 430, cc.color(38, 66, 114, 235), cc.color(255, 255, 255), this.overlayLayer);
            cloudPanel.opacity = 248;
            this.makeLabel("LeaderboardTitle", "LEADERBOARD", 0, 166, 46, cc.color(255, 230, 92), this.overlayLayer);
            this.drawLeaderboardRows(cloudEntries, "CLOUD SCORES");
            this.makeButton("BACK", 0, -176, () => this.showMenu(), this.overlayLayer);
        });
    }

    private drawLeaderboardRows(entries: LeaderboardEntry[], source: string) {
        this.makeLabel("LeaderboardSource", source + "  |  " + this.firebaseStatusText(), 0, 112, 18, cc.color(210, 230, 255), this.overlayLayer);
        if (entries.length === 0) {
            this.makeLabel("LeaderboardEmpty", "NO SCORES YET", 0, 45, 26, cc.Color.WHITE, this.overlayLayer);
        } else {
            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                const text =
                    (i + 1).toString() + ".  " +
                    this.shortEmail(entry.email || "LOCAL") + "  " +
                    entry.score.toString() + "  " +
                    entry.result + "  " +
                    "TIME " + entry.time.toString() + "  " +
                    entry.date;
                this.makeLabel("LeaderboardRow_" + i.toString(), text, 0, 72 - i * 34, 18, cc.Color.WHITE, this.overlayLayer);
            }
        }
    }

    private makeOverlayPanel(title: string, subtitle: string, buttons: { text: string; action: () => void }[]) {
        this.makeRect("OverlayShade", 0, 0, 960, 540, cc.color(0, 0, 0, 135), null, this.overlayLayer);

        const panelHeight = buttons.length >= 4 ? 500 : (buttons.length >= 3 ? 390 : 310);
        const titleY = buttons.length >= 4 ? 188 : (buttons.length >= 3 ? 128 : 95);
        const subtitleY = buttons.length >= 4 ? 138 : (buttons.length >= 3 ? 72 : 42);
        const panel = this.makeRect("Panel", 0, 0, 560, panelHeight, cc.color(38, 66, 114, 230), cc.color(255, 255, 255), this.overlayLayer);
        panel.opacity = 245;

        this.makeLabel("PanelTitle", title, 0, titleY, 54, cc.color(255, 230, 92), this.overlayLayer);
        this.makeLabel("PanelSubtitle", subtitle, 0, subtitleY, 18, cc.Color.WHITE, this.overlayLayer).lineHeight = 24;

        const spacing = buttons.length >= 4 ? 58 : 72;
        const startY = buttons.length >= 4 ? 74 : (buttons.length === 1 ? -62 : (buttons.length === 2 ? -36 : -18));
        for (let i = 0; i < buttons.length; i++) {
            this.makeButton(buttons[i].text, 0, startY - i * spacing, buttons[i].action, this.overlayLayer);
        }
    }

    private makeButton(text: string, x: number, y: number, action: () => void, parent: cc.Node): cc.Node {
        const node = this.makeRect("Button_" + text, x, y, 230, 54, cc.color(245, 150, 46), cc.color(90, 45, 0), parent);
        node.on(cc.Node.EventType.TOUCH_END, action, this);
        const label = this.makeLabel("Label", text, 0, 0, 22, cc.Color.WHITE, node);
        label.enableBold = true;
        return node;
    }

    private resetStats() {
        this.cameraX = 0;
        this.flagSlideTimer = 0;
        this.lives = 3;
        this.score = 0;
        this.timer = 240;
        this.poweredUp = false;
        this.respawning = false;
        this.invincible = 0;
        this.leftDown = false;
        this.rightDown = false;
        this.jumpQueued = false;
        this.playerX = 130;
        this.playerY = -150;
        this.playerPrevY = this.playerY;
        this.playerVX = 0;
        this.playerVY = 0;
        this.playerDir = 1;
        this.grounded = false;
        this.jumpCount = 0;
    }

    private clearWorld() {
        this.worldLayer.removeAllChildren();
        this.solids = [];
        this.enemies = [];
        this.mushrooms = [];
        this.traps = [];
        this.plants = [];
        this.frogs = [];
        this.flagClothNode = null;
        this.playerNode = null;
    }

    private buildLevel() {
        this.clearWorld();
        this.worldLayer.setPosition(-480, 0);
        this.bgLayer.setPosition(-480, 0);

        this.addGround("Ground_A", 0, 900);
        this.addGround("Ground_B", 1080, 780);
        this.addGround("Ground_C", 1980, 1420);

        this.addPlatform("Platform_A", 500, -45, 260, 42);
        this.addPlatform("Platform_B", 870, 70, 220, 42);
        this.addPlatform("Platform_C", 1390, 10, 260, 42);
        this.addPlatform("Platform_D", 1780, 98, 230, 42);
        this.addPlatform("Platform_E", 2460, -20, 280, 42);

        this.addQuestionBlock(420, -58, "mushroom");
        this.addQuestionBlock(1025, 75, "coin");
        this.addQuestionBlock(1740, 40, "trap");
        this.addQuestionBlock(2220, 70, "coin");
        this.addQuestionBlock(2670, 76, "mushroom");

        this.addEnemy("Goomba_A", 620, -173, 510, 830, 88);
        this.addEnemy("Goomba_B", 1220, -173, 1120, 1680, 96);
        this.addEnemy("Goomba_C", 2110, -173, 1980, 2380, 110);
        this.addEnemy("Goomba_D", 2630, -173, 2440, 3040, 100);
        this.addPlantPipe("PlantPipe_A", 1515);
        this.addPlantPipe("PlantPipe_B", 2925);
        this.addFrogEnemy("Snapper_A", 1875, -173);
        this.addFrogEnemy("Snapper_B", 2525, -173);

        this.addFlag();
        this.createPlayer();
        this.updateCamera();
    }

    private addGround(name: string, left: number, width: number) {
        const x = left + width / 2;
        const y = -226;
        const node = this.makeRect(name, x, y, width, 64, cc.color(170, 92, 38), cc.color(90, 48, 24), this.worldLayer);
        const top = this.makeRect(name + "_Grass", 0, 33, width, 14, cc.color(75, 205, 75), null, node);
        top.opacity = 255;

        for (let px = -width / 2 + 24; px < width / 2; px += 48) {
            const tile = this.makeRect(name + "_Tile", px, 0, 42, 42, cc.color(196, 112, 50), cc.color(110, 60, 28), node);
            tile.opacity = 130;
        }

        this.solids.push({ node, x, y, width, height: 64 });
    }

    private addPlatform(name: string, x: number, y: number, width: number, height: number) {
        const node = this.makeRect(name, x, y, width, height, cc.color(196, 112, 50), cc.color(86, 45, 24), this.worldLayer);
        this.makeRect(name + "_Top", 0, height / 2 - 5, width, 10, cc.color(78, 202, 82), null, node);
        this.solids.push({ node, x, y, width, height });
    }

    private addQuestionBlock(x: number, y: number, questionType: "mushroom" | "coin" | "trap") {
        const node = this.makeRect("QuestionBlock", x, y, 48, 48, cc.color(245, 174, 31), cc.color(130, 70, 0), this.worldLayer);
        const spriteNode = new cc.Node("QuestionSprite");
        spriteNode.parent = node;
        spriteNode.setScale(3.0, 3.0);
        const questionSprite = spriteNode.addComponent(cc.Sprite);
        if (this.questionFrames.length > 0) questionSprite.spriteFrame = this.questionFrames[0];

        const label = this.makeLabel("QuestionMark", "?", 0, -2, 36, cc.Color.WHITE, node);
        label.enableBold = true;
        label.node.active = this.questionFrames.length === 0;
        this.solids.push({ node, x, y, width: 48, height: 48, question: true, questionType, used: false, label, questionSprite });
    }

    private addEnemy(name: string, x: number, y: number, left: number, right: number, speed: number) {
        const node = new cc.Node(name);
        node.parent = this.worldLayer;
        node.setPosition(x, y);
        node.setContentSize(44, 42);

        const spriteNode = new cc.Node("EnemySprite");
        spriteNode.parent = node;
        spriteNode.setScale(2.0, 2.0);
        const sprite = spriteNode.addComponent(cc.Sprite);

        this.enemies.push({
            node,
            sprite,
            x,
            y,
            width: 44,
            height: 42,
            left,
            right,
            speed,
            dir: -1,
            alive: true,
            deadTimer: 0
        });
    }

    private addPlantPipe(name: string, x: number) {
        const pipeGroundY = -194;
        const pipeTopY = -118;
        const node = new cc.Node(name);
        node.parent = this.worldLayer;
        node.setPosition(x, pipeGroundY);
        node.setContentSize(82, 180);

        this.makeRect("PipeBody", 0, 30, 58, 64, cc.color(34, 170, 72), cc.color(16, 100, 42), node);
        this.makeRect("PipeLip", 0, 66, 76, 26, cc.color(65, 210, 85), cc.color(16, 100, 42), node);
        this.makeRect("PipeShine", -18, 30, 8, 56, cc.color(120, 245, 130), null, node).opacity = 125;
        this.solids.push({ node, x, y: -156, width: 76, height: 76 });

        const stemNode = new cc.Node("PlantStem");
        stemNode.parent = node;
        stemNode.setPosition(0, 80);
        stemNode.setScale(2.2, 0.05);
        if (this.plantStemFrame) {
            const stemSprite = stemNode.addComponent(cc.Sprite);
            stemSprite.spriteFrame = this.plantStemFrame;
        } else {
            this.makeRect("StemFallback", 0, 0, 14, 52, cc.color(24, 150, 50), cc.color(8, 80, 25), stemNode);
        }

        const mouthNode = new cc.Node("PlantMouth");
        mouthNode.parent = node;
        mouthNode.setPosition(0, 74);
        mouthNode.setScale(2.25, 2.25);
        const mouthSprite = mouthNode.addComponent(cc.Sprite);
        if (this.plantMouthFrames.length > 0) mouthSprite.spriteFrame = this.plantMouthFrames[0];

        this.plants.push({
            node,
            mouthSprite,
            stemNode,
            x,
            pipeTopY,
            width: 50,
            height: 120,
            timer: 0,
            emerge: 0,
            active: false
        });
    }

    private addFrogEnemy(name: string, x: number, y: number) {
        const node = new cc.Node(name);
        node.parent = this.worldLayer;
        node.setPosition(x, y);
        node.setContentSize(50, 44);

        const bodyNode = new cc.Node("SnapperBody");
        bodyNode.parent = node;
        bodyNode.setScale(2.25, 2.25);
        if (this.frogFrame) {
            const sprite = bodyNode.addComponent(cc.Sprite);
            sprite.spriteFrame = this.frogFrame;
        } else {
            this.makeRect("SnapperFallback", 0, 0, 42, 34, cc.color(60, 170, 75), cc.color(25, 80, 30), bodyNode);
        }

        const upperNode = new cc.Node("SnapperUpper");
        upperNode.parent = node;
        upperNode.setContentSize(52, 22);
        const upperMask = upperNode.addComponent(cc.Mask);
        upperMask.type = cc.Mask.Type.RECT;
        if (this.frogFrame) {
            const upperSpriteNode = new cc.Node("UpperSprite");
            upperSpriteNode.parent = upperNode;
            upperSpriteNode.setPosition(0, -8);
            upperSpriteNode.setScale(2.25, 2.25);
            const upperSprite = upperSpriteNode.addComponent(cc.Sprite);
            upperSprite.spriteFrame = this.frogFrame;
            upperNode.opacity = 210;
        } else {
            this.makeRect("UpperFallback", 0, 0, 42, 18, cc.color(75, 195, 85), cc.color(25, 80, 30), upperNode);
        }

        const mouthGap = this.makeRect("SnapperMouthGap", 0, 10, 34, 8, cc.color(18, 28, 18), null, node);
        mouthGap.active = false;

        this.frogs.push({
            node,
            upperNode,
            mouthGap,
            x,
            y,
            width: 50,
            height: 44,
            timer: Math.random() * 1.2
        });
    }

    private addFlag() {
        const node = new cc.Node("GoalFlag");
        node.parent = this.worldLayer;
        node.setPosition(3260, -30);
        node.setContentSize(112, 310);

        this.makeRect("FlagPole", 0, 0, 8, 330, cc.color(235, 235, 235), cc.color(120, 120, 120), node);

        const cloth = new cc.Node("SlidingFlag");
        cloth.parent = node;
        cloth.setPosition(24, 105);
        cloth.setContentSize(72, 62);
        const g = cloth.addComponent(cc.Graphics);
        g.fillColor = cc.color(238, 35, 35);
        g.circle(7, 30, 8);
        g.fill();
        g.fillColor = cc.Color.WHITE;
        g.moveTo(-4, 22);
        g.lineTo(56, 22);
        g.lineTo(25, -18);
        g.lineTo(-4, -2);
        g.close();
        g.fill();
        g.fillColor = cc.color(238, 35, 35);
        g.rect(10, -7, 18, 18);
        g.fill();
        g.fillColor = cc.Color.WHITE;
        g.circle(19, 2, 4);
        g.fill();
        this.flagClothNode = cloth;
    }

    private refreshFlagSprite() {
        return;
    }

    private createPlayer() {
        this.playerNode = new cc.Node("Player");
        this.playerNode.parent = this.worldLayer;
        this.playerNode.setContentSize(this.playerWidth, this.playerHeight);
        this.playerNode.setPosition(this.playerX, this.playerY);

        this.playerFallback = this.playerNode.addComponent(cc.Graphics);
        this.drawPlayerFallback(cc.color(220, 40, 40));

        const spriteNode = new cc.Node("PlayerSprite");
        spriteNode.parent = this.playerNode;
        spriteNode.setScale(3.0, 3.0);
        this.playerSprite = spriteNode.addComponent(cc.Sprite);
        if (this.playerIdle) this.playerSprite.spriteFrame = this.playerIdle;
    }

    private drawPlayerFallback(color: cc.Color) {
        if (!this.playerFallback) return;
        this.playerFallback.clear();
        this.playerFallback.fillColor = color;
        this.playerFallback.rect(-this.playerWidth / 2, -this.playerHeight / 2, this.playerWidth, this.playerHeight);
        this.playerFallback.fill();
        this.playerFallback.strokeColor = cc.color(60, 20, 20);
        this.playerFallback.lineWidth = 3;
        this.playerFallback.rect(-this.playerWidth / 2, -this.playerHeight / 2, this.playerWidth, this.playerHeight);
        this.playerFallback.stroke();
    }

    private updatePlayer(dt: number) {
        this.playerPrevY = this.playerY;
        if (this.invincible > 0) {
            this.invincible -= dt;
            this.playerNode.opacity = Math.floor(this.invincible * 10) % 2 === 0 ? 160 : 255;
        } else {
            this.playerNode.opacity = 255;
        }

        const moveSpeed = this.poweredUp ? 255 : 235;
        this.playerVX = 0;
        if (this.leftDown) this.playerVX -= moveSpeed;
        if (this.rightDown) this.playerVX += moveSpeed;
        if (this.playerVX !== 0) this.playerDir = this.playerVX > 0 ? 1 : -1;

        if (this.jumpQueued && (this.grounded || this.jumpCount < this.maxJumps)) {
            this.playerVY = this.poweredUp ? 760 : 710;
            this.grounded = false;
            this.jumpQueued = false;
            this.jumpCount++;
            if (this.jumpSfx) cc.audioEngine.playEffect(this.jumpSfx, false);
        }

        this.playerX += this.playerVX * dt;
        this.resolveHorizontalCollisions();

        this.playerVY += this.gravity * dt;
        if (this.playerVY < -1200) this.playerVY = -1200;
        this.playerY += this.playerVY * dt;
        this.resolveVerticalCollisions();

        if (this.playerY < -360) {
            this.loseLife(true);
            return;
        }

        this.playerNode.setPosition(this.playerX, this.playerY);
        this.playerNode.scaleX = this.playerDir;
    }

    private resolveHorizontalCollisions() {
        const rect = this.playerRect();
        for (let i = 0; i < this.solids.length; i++) {
            const solid = this.solids[i];
            const s = this.rectFor(solid.x, solid.y, solid.width, solid.height);
            if (!this.rectsOverlap(rect, s)) continue;
            if (this.playerVX > 0) this.playerX = s.xMin - this.playerWidth / 2;
            else if (this.playerVX < 0) this.playerX = s.xMax + this.playerWidth / 2;
        }

        this.playerX = Math.max(this.playerWidth / 2, Math.min(this.levelWidth - this.playerWidth / 2, this.playerX));
    }

    private resolveVerticalCollisions() {
        this.grounded = false;
        const rect = this.playerRect();
        const prevBottom = this.playerPrevY - this.playerHeight / 2;
        const prevTop = this.playerPrevY + this.playerHeight / 2;

        for (let i = 0; i < this.solids.length; i++) {
            const solid = this.solids[i];
            const s = this.rectFor(solid.x, solid.y, solid.width, solid.height);
            if (!this.rectsOverlap(rect, s)) continue;

            const currentBottom = this.playerY - this.playerHeight / 2;
            const currentTop = this.playerY + this.playerHeight / 2;

            if (this.playerVY <= 0 && prevBottom >= s.yMax - 6 && currentBottom <= s.yMax) {
                this.playerY = s.yMax + this.playerHeight / 2;
                this.playerVY = 0;
                this.grounded = true;
                this.jumpCount = 0;
            } else if (this.playerVY > 0 && prevTop <= s.yMin + 8 && currentTop >= s.yMin) {
                this.playerY = s.yMin - this.playerHeight / 2;
                this.playerVY = -140;
                if (solid.question) this.hitQuestionBlock(solid);
            }
        }
    }

    private updateEnemies(dt: number) {
        for (let i = 0; i < this.enemies.length; i++) {
            const enemy = this.enemies[i];
            if (!enemy.alive) {
                enemy.deadTimer -= dt;
                if (enemy.deadTimer <= 0) enemy.node.active = false;
                continue;
            }

            enemy.x += enemy.dir * enemy.speed * dt;
            if (enemy.x < enemy.left) {
                enemy.x = enemy.left;
                enemy.dir = 1;
            } else if (enemy.x > enemy.right) {
                enemy.x = enemy.right;
                enemy.dir = -1;
            }

            enemy.node.setPosition(enemy.x, enemy.y);
            enemy.node.scaleX = enemy.dir > 0 ? -1 : 1;
        }
    }

    private updatePlants(dt: number) {
        const cycle = 3.6;
        for (let i = 0; i < this.plants.length; i++) {
            const plant = this.plants[i];
            plant.timer = (plant.timer + dt) % cycle;

            let emerge = 0;
            if (plant.timer < 0.85) {
                emerge = plant.timer / 0.85;
            } else if (plant.timer < 2.15) {
                emerge = 1;
            } else if (plant.timer < 3.0) {
                emerge = 1 - (plant.timer - 2.15) / 0.85;
            }

            emerge = Math.max(0, Math.min(1, emerge));
            plant.emerge = emerge;
            plant.active = emerge > 0.12;

            const mouthNode = plant.mouthSprite ? plant.mouthSprite.node : null;
            if (mouthNode) {
                mouthNode.active = emerge > 0.04;
                mouthNode.y = 74 + emerge * 78;
            }

            plant.stemNode.active = emerge > 0.04;
            plant.stemNode.y = 78 + emerge * 34;
            plant.stemNode.scaleY = Math.max(0.05, emerge * 2.7);
        }
    }

    private updateFrogs(dt: number) {
        for (let i = 0; i < this.frogs.length; i++) {
            const frog = this.frogs[i];
            frog.timer += dt;
            const wave = (Math.sin(frog.timer * 3.2) + 1) * 0.5;
            const open = Math.max(0, Math.min(1, (wave - 0.22) / 0.78));

            frog.upperNode.y = 8 + open * 13;
            frog.upperNode.angle = open * 3;
            frog.mouthGap.active = open > 0.08;
            frog.mouthGap.scaleY = Math.max(0.15, open * 1.7);
        }
    }

    private updateMushrooms(dt: number) {
        for (let i = this.mushrooms.length - 1; i >= 0; i--) {
            const item = this.mushrooms[i];
            if (!item.alive) {
                item.node.destroy();
                this.mushrooms.splice(i, 1);
                continue;
            }

            item.x += item.vx * dt;
            let itemRect = this.rectFor(item.x, item.y, item.width, item.height);
            for (let s = 0; s < this.solids.length; s++) {
                const solid = this.rectFor(this.solids[s].x, this.solids[s].y, this.solids[s].width, this.solids[s].height);
                if (!this.rectsOverlap(itemRect, solid)) continue;
                if (item.vx > 0) item.x = solid.xMin - item.width / 2;
                else item.x = solid.xMax + item.width / 2;
                item.vx *= -1;
                itemRect = this.rectFor(item.x, item.y, item.width, item.height);
            }

            item.vy += this.gravity * dt;
            item.y += item.vy * dt;
            itemRect = this.rectFor(item.x, item.y, item.width, item.height);
            for (let s = 0; s < this.solids.length; s++) {
                const solid = this.rectFor(this.solids[s].x, this.solids[s].y, this.solids[s].width, this.solids[s].height);
                if (!this.rectsOverlap(itemRect, solid)) continue;
                if (item.vy <= 0) {
                    item.y = solid.yMax + item.height / 2;
                    item.vy = 0;
                }
            }

            if (item.y < -360) item.alive = false;
            item.node.setPosition(item.x, item.y);
        }
    }

    private updateTraps(dt: number) {
        const player = this.playerRect();
        for (let i = this.traps.length - 1; i >= 0; i--) {
            const trap = this.traps[i];
            if (!trap.alive) {
                trap.node.destroy();
                this.traps.splice(i, 1);
                continue;
            }

            trap.vy += this.gravity * dt;
            trap.y += trap.vy * dt;
            if (trap.vy < 0) trap.armed = true;

            if (trap.armed && this.rectsOverlap(player, this.rectFor(trap.x, trap.y, trap.width, trap.height))) {
                trap.alive = false;
                if (this.poweredUp) this.powerDown();
                else this.loseLife(false);
                continue;
            }

            if (trap.y < -360) trap.alive = false;
            trap.node.setPosition(trap.x, trap.y);
        }
    }

    private checkEnemyHits() {
        const player = this.playerRect();
        const prevBottom = this.playerPrevY - this.playerHeight / 2;

        for (let i = 0; i < this.enemies.length; i++) {
            const enemy = this.enemies[i];
            if (!enemy.alive) continue;
            const e = this.rectFor(enemy.x, enemy.y, enemy.width, enemy.height);
            if (!this.rectsOverlap(player, e)) continue;

            const stomp = this.playerVY <= 0 && prevBottom >= e.yMax - 12;
            if (stomp) {
                enemy.alive = false;
                enemy.deadTimer = 0.45;
                enemy.node.scaleY = 0.35;
                enemy.y = e.yMin + 8;
                enemy.node.setPosition(enemy.x, enemy.y);
                if (enemy.sprite && this.enemyDead) enemy.sprite.spriteFrame = this.enemyDead;
                this.playerVY = 560;
                this.score += 100;
                this.messageLabel.string = "+100 STOMP";
                if (this.stompSfx) cc.audioEngine.playEffect(this.stompSfx, false);
            } else {
                if (this.poweredUp) this.powerDown();
                else this.loseLife(false);
            }
        }
    }

    private checkPlantHits() {
        const player = this.playerRect();
        for (let i = 0; i < this.plants.length; i++) {
            const plant = this.plants[i];
            if (!plant.active) continue;

            const height = 42 + plant.emerge * 80;
            const y = plant.pipeTopY + height / 2;
            if (this.rectsOverlap(player, this.rectFor(plant.x, y, plant.width, height))) {
                this.hurtPlayer();
            }
        }
    }

    private checkFrogHits() {
        const player = this.playerRect();
        for (let i = 0; i < this.frogs.length; i++) {
            const frog = this.frogs[i];
            if (this.rectsOverlap(player, this.rectFor(frog.x, frog.y, frog.width, frog.height))) {
                this.hurtPlayer();
            }
        }
    }

    private hurtPlayer() {
        if (this.poweredUp) this.powerDown();
        else this.loseLife(false);
    }

    private checkMushroomPickup() {
        const player = this.playerRect();
        for (let i = 0; i < this.mushrooms.length; i++) {
            const item = this.mushrooms[i];
            if (!item.alive) continue;
            if (!this.rectsOverlap(player, this.rectFor(item.x, item.y, item.width, item.height))) continue;

            item.alive = false;
            this.poweredUp = true;
            this.resizePlayer(40, 66, 3.9);
            this.invincible = Math.max(this.invincible, 1.0);
            this.score += 100;
            this.messageLabel.string = "POWER UP!";
            this.drawPlayerFallback(cc.color(240, 70, 50));
            if (this.powerUpSfx) cc.audioEngine.playEffect(this.powerUpSfx, false);
        }
    }

    private resizePlayer(width: number, height: number, spriteScale: number) {
        if (!this.playerNode) return;

        const bottom = this.playerY - this.playerHeight / 2;
        this.playerWidth = width;
        this.playerHeight = height;
        this.playerY = bottom + this.playerHeight / 2;
        this.playerPrevY = this.playerY;
        this.playerNode.setContentSize(this.playerWidth, this.playerHeight);
        this.playerNode.setPosition(this.playerX, this.playerY);
        if (this.playerSprite) this.playerSprite.node.setScale(spriteScale, spriteScale);
    }

    private powerDown() {
        if (this.invincible > 0 || !this.poweredUp) return;

        this.poweredUp = false;
        this.resizePlayer(34, 50, 3.0);
        this.invincible = 1.8;
        this.messageLabel.string = "POWER DOWN!";
        this.drawPlayerFallback(cc.color(220, 40, 40));
        this.playDamageSfx();
    }

    private checkGoal() {
        const player = this.playerRect();
        const goal = this.rectFor(3260, -76, 112, 310);
        if (this.rectsOverlap(player, goal)) {
            this.startFlagSlide();
        }
    }

    private startFlagSlide() {
        if (this.state !== "playing") return;

        this.state = "sliding";
        this.flagSlideTimer = 0;
        this.leftDown = false;
        this.rightDown = false;
        this.jumpQueued = false;
        this.playerVX = 0;
        this.playerVY = 0;
        this.grounded = true;
        this.jumpCount = 0;
        this.playerDir = 1;
        this.playerX = 3232;
        this.messageLabel.string = "FLAG!";
        this.playFlagSlideSfx();
        if (this.playerNode) {
            this.playerNode.scaleX = 1;
            this.playerNode.setPosition(this.playerX, this.playerY);
        }
    }

    private updateFlagSlide(dt: number) {
        this.playerX = 3232;
        this.playerY = Math.max(this.flagSlideTargetY, this.playerY - 260 * dt);
        if (this.flagClothNode) this.flagClothNode.y = Math.max(-100, this.flagClothNode.y - 260 * dt);
        if (this.playerNode) {
            this.playerNode.scaleX = 1;
            this.playerNode.setPosition(this.playerX, this.playerY);
        }

        const flagDone = !this.flagClothNode || this.flagClothNode.y <= -99.5;
        if (this.playerY <= this.flagSlideTargetY + 0.5 && flagDone) {
            this.flagSlideTimer += dt;
            if (this.flagSlideTimer >= 0.35) this.showClear();
        } else {
            this.flagSlideTimer = 0;
        }
    }

    private hitQuestionBlock(block: Solid) {
        if (block.used) return;
        block.used = true;
        const reward = block.questionType || "mushroom";
        if (reward === "coin") {
            this.score += 100;
            this.messageLabel.string = "+100 COIN";
        } else if (reward === "trap") {
            this.messageLabel.string = "WATCH OUT!";
        } else {
            this.score += 50;
            this.messageLabel.string = "+50 MUSHROOM";
        }
        if (this.coinSfx) cc.audioEngine.playEffect(this.coinSfx, false);

        const graphics = block.node.getComponent(cc.Graphics);
        if (graphics) {
            graphics.clear();
            graphics.fillColor = cc.color(130, 130, 130);
            graphics.rect(-24, -24, 48, 48);
            graphics.fill();
            graphics.strokeColor = cc.color(80, 80, 80);
            graphics.lineWidth = 4;
            graphics.rect(-24, -24, 48, 48);
            graphics.stroke();
        }

        if (block.label) block.label.string = "";
        if (block.questionSprite) block.questionSprite.node.active = false;
        block.node.runAction(cc.sequence(cc.moveBy(0.08, 0, 12), cc.moveBy(0.08, 0, -12)));
        if (reward === "coin") this.spawnCoin(block.x, block.y + 58);
        else if (reward === "trap") this.spawnTrap(block.x, block.y + 68);
        else this.spawnMushroom(block.x, block.y + 62);
    }

    private spawnCoin(x: number, y: number) {
        const node = new cc.Node("CoinReward");
        node.parent = this.worldLayer;
        node.setPosition(x, y);
        node.setContentSize(28, 28);

        const g = node.addComponent(cc.Graphics);
        g.fillColor = cc.color(255, 215, 40);
        g.circle(0, 0, 14);
        g.fill();
        g.strokeColor = cc.color(180, 112, 0);
        g.lineWidth = 3;
        g.circle(0, 0, 14);
        g.stroke();
        g.fillColor = cc.color(255, 245, 120);
        g.rect(-2, -8, 4, 16);
        g.fill();

        node.runAction(cc.sequence(
            cc.spawn(cc.moveBy(0.34, 0, 72), cc.rotateBy(0.34, 360)),
            cc.fadeOut(0.16),
            cc.callFunc(() => node.destroy())
        ));
    }

    private spawnMushroom(x: number, y: number) {
        const node = new cc.Node("Mushroom");
        node.parent = this.worldLayer;
        node.setPosition(x, y);
        node.setContentSize(34, 34);

        const spriteNode = new cc.Node("MushroomSprite");
        spriteNode.parent = node;
        spriteNode.setScale(2.2, 2.2);
        const sprite = spriteNode.addComponent(cc.Sprite);
        if (this.mushroomFrame) sprite.spriteFrame = this.mushroomFrame;

        this.mushrooms.push({
            node,
            sprite,
            x,
            y,
            width: 34,
            height: 34,
            vx: 105,
            vy: 260,
            alive: true
        });
    }

    private spawnTrap(x: number, y: number) {
        const node = new cc.Node("TrapBrick");
        node.parent = this.worldLayer;
        node.setPosition(x, y);
        node.setContentSize(36, 36);

        if (this.trapFrame) {
            const spriteNode = new cc.Node("TrapSprite");
            spriteNode.parent = node;
            spriteNode.setScale(2.1, 2.1);
            const sprite = spriteNode.addComponent(cc.Sprite);
            sprite.spriteFrame = this.trapFrame;
        } else {
            this.makeRect("TrapFallback", 0, 0, 36, 36, cc.color(150, 85, 45), cc.color(80, 40, 22), node);
        }

        this.traps.push({
            node,
            x,
            y,
            width: 36,
            height: 36,
            vy: 150,
            armed: false,
            alive: true
        });
    }

    private loseLife(respawn: boolean) {
        if (this.invincible > 0 || this.respawning || this.state !== "playing") return;

        this.lives -= 1;
        this.messageLabel.string = "OUCH!";
        this.playDamageSfx();
        this.updateHud();

        if (this.lives <= 0) {
            this.respawning = true;
            this.scheduleOnce(() => {
                this.respawning = false;
                this.showGameOver();
            }, 0.45);
            return;
        }

        if (!respawn) {
            this.invincible = 1.8;
            return;
        }

        this.respawning = true;
        this.scheduleOnce(() => {
            this.playerX = this.getSafeRespawnX();
            this.playerY = -150;
            this.playerPrevY = this.playerY;
            this.playerVX = 0;
            this.playerVY = 0;
            this.invincible = 1.8;
            this.respawning = false;
            this.playerNode.setPosition(this.playerX, this.playerY);
            this.updateHud();
        }, 0.55);
    }

    private getSafeRespawnX(): number {
        if (this.cameraX >= 1840) return 2050;
        if (this.cameraX >= 900) return 1120;
        return 130;
    }

    private playBgm() {
        if (!this.bgm) return;
        if (this.state === "gameover" || this.state === "clear") return;
        if (!cc.audioEngine.isMusicPlaying()) {
            cc.audioEngine.playMusic(this.bgm, true);
        }
    }

    private playDamageSfx() {
        if (!this.loseLifeSfx) return;
        const id = cc.audioEngine.playEffect(this.loseLifeSfx, false);
        this.scheduleOnce(() => cc.audioEngine.stopEffect(id), 0.3);
    }

    private playFlagSlideSfx() {
        if (!this.loseLifeSfx) return;
        const id = cc.audioEngine.playEffect(this.loseLifeSfx, false);
        cc.audioEngine.setCurrentTime(id, 0.3);
        cc.audioEngine.setVolume(id, 1.8);
        const engine: any = cc.audioEngine;
        if (engine.setPlaybackRate) engine.setPlaybackRate(id, 1.15);
    }

    private updateCamera() {
        this.cameraX = Math.max(0, Math.min(this.levelWidth - this.screenWidth, this.playerX - 390));
        this.worldLayer.x = -480 - this.cameraX;
        this.bgLayer.x = -480 - this.cameraX * 0.22;
    }

    private animateSprites() {
        if (this.playerSprite) {
            let frame: cc.SpriteFrame = null;
            if (!this.grounded && this.playerJump) {
                frame = this.playerJump;
            } else if (Math.abs(this.playerVX) > 1 && this.playerWalk.length > 0) {
                const index = Math.floor(this.animationTime * 10) % this.playerWalk.length;
                frame = this.playerWalk[index];
            } else {
                frame = this.playerIdle;
            }

            if (frame) this.playerSprite.spriteFrame = frame;
        }

        if (this.playerFallback) {
            this.playerFallback.enabled = !this.playerSprite || !this.playerSprite.spriteFrame;
        }

        for (let i = 0; i < this.solids.length; i++) {
            const solid = this.solids[i];
            if (!solid.question || solid.used) continue;
            if (solid.questionSprite && this.questionFrames.length > 0) {
                const index = Math.floor(this.animationTime * 8 + i) % this.questionFrames.length;
                solid.questionSprite.spriteFrame = this.questionFrames[index];
                if (solid.label) solid.label.node.active = false;
            } else if (solid.label) {
                solid.label.node.angle = 0;
                solid.label.node.scaleX = Math.cos(this.animationTime * 5 + i * 0.4);
            }
        }

        for (let i = 0; i < this.enemies.length; i++) {
            const enemy = this.enemies[i];
            if (!enemy.sprite) continue;
            if (!enemy.alive) {
                if (this.enemyDead) enemy.sprite.spriteFrame = this.enemyDead;
                continue;
            }

            if (this.enemyWalk.length > 0) {
                const index = Math.floor(this.animationTime * 8 + i) % this.enemyWalk.length;
                enemy.sprite.spriteFrame = this.enemyWalk[index];
            }
        }

        if (this.plantMouthFrames.length > 0) {
            for (let i = 0; i < this.plants.length; i++) {
                const plant = this.plants[i];
                if (!plant.mouthSprite) continue;
                const index = Math.floor(this.animationTime * 7 + i) % this.plantMouthFrames.length;
                plant.mouthSprite.spriteFrame = this.plantMouthFrames[index];
            }
        }
    }

    private updateHud() {
        if (this.lifeLabel) this.lifeLabel.string = "LIFE x " + this.lives.toString();
        if (this.scoreLabel) this.scoreLabel.string = "SCORE " + this.score.toString();
        if (this.timerLabel) this.timerLabel.string = "TIME " + Math.ceil(this.timer).toString();
    }

    private saveLeaderboard(result: string) {
        const entries = this.loadLeaderboard();
        entries.push({
            score: this.score,
            time: Math.max(0, Math.ceil(this.timer)),
            result,
            date: this.formatDate(new Date()),
            email: this.currentUser ? this.currentUser.email : "LOCAL"
        });

        entries.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return b.time - a.time;
        });

        try {
            cc.sys.localStorage.setItem(this.leaderboardKey, JSON.stringify(entries.slice(0, 5)));
        } catch (e) {
            cc.warn("Failed to save leaderboard", e);
        }

        this.saveFirebaseScore(result);
        this.saveProgress(true);
    }

    private loadLeaderboard(): LeaderboardEntry[] {
        try {
            const raw = cc.sys.localStorage.getItem(this.leaderboardKey);
            if (!raw) return [];

            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];

            const entries: LeaderboardEntry[] = [];
            for (let i = 0; i < parsed.length; i++) {
                const item = parsed[i];
                if (!item) continue;
                const score = Number(item.score);
                const time = Number(item.time);
                if (isNaN(score) || isNaN(time)) continue;
                entries.push({
                    score,
                    time,
                    result: item.result === "CLEAR" ? "CLEAR" : "GAME OVER",
                    date: typeof item.date === "string" ? item.date : "",
                    email: typeof item.email === "string" ? item.email : "LOCAL"
                });
            }

            entries.sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return b.time - a.time;
            });
            return entries.slice(0, 5);
        } catch (e) {
            cc.warn("Failed to load leaderboard", e);
            return [];
        }
    }

    private saveFirebaseScore(result: string) {
        if (!this.firebaseReady || !this.firebaseDb || !this.currentUser) return;

        this.firebaseDb.collection("leaderboard").add({
            uid: this.currentUser.uid,
            email: this.currentUser.email || "PLAYER",
            score: this.score,
            time: Math.max(0, Math.ceil(this.timer)),
            result,
            date: this.formatDate(new Date()),
            createdAt: this.firebaseNamespace.firestore.FieldValue.serverTimestamp()
        }).catch((e: any) => cc.warn("Failed to save cloud score", e));
    }

    private loadFirebaseLeaderboard(done: (entries: LeaderboardEntry[]) => void) {
        if (!this.firebaseReady || !this.firebaseDb) return;

        this.firebaseDb.collection("leaderboard")
            .orderBy("score", "desc")
            .limit(10)
            .get()
            .then((snap: any) => {
                const entries: LeaderboardEntry[] = [];
                snap.forEach((doc: any) => {
                    const data = doc.data() || {};
                    const score = Number(data.score);
                    const time = Number(data.time);
                    if (isNaN(score) || isNaN(time)) return;
                    entries.push({
                        score,
                        time,
                        result: data.result === "CLEAR" ? "CLEAR" : "GAME OVER",
                        date: typeof data.date === "string" ? data.date : "",
                        email: typeof data.email === "string" ? data.email : "PLAYER"
                    });
                });

                entries.sort((a, b) => {
                    if (b.score !== a.score) return b.score - a.score;
                    return b.time - a.time;
                });
                done(entries.slice(0, 5));
            })
            .catch((e: any) => {
                cc.warn("Failed to load cloud leaderboard", e);
                done(this.loadLeaderboard());
            });
    }

    private signUp() {
        if (!this.ensureFirebaseReady()) return;

        const email = this.ask("Email");
        const password = this.ask("Password, at least 6 chars");
        if (!email || !password) return;

        this.firebaseAuth.createUserWithEmailAndPassword(email, password)
            .then(() => this.showAccountPanel("SIGN UP OK"))
            .catch((e: any) => this.showAccountPanel(this.cleanFirebaseError(e)));
    }

    private login() {
        if (!this.ensureFirebaseReady()) return;

        const email = this.ask("Email");
        const password = this.ask("Password");
        if (!email || !password) return;

        this.firebaseAuth.signInWithEmailAndPassword(email, password)
            .then(() => this.showAccountPanel("LOGIN OK"))
            .catch((e: any) => this.showAccountPanel(this.cleanFirebaseError(e)));
    }

    private logout() {
        if (!this.ensureFirebaseReady()) return;

        this.firebaseAuth.signOut()
            .then(() => this.showAccountPanel("LOGOUT OK"))
            .catch((e: any) => this.showAccountPanel(this.cleanFirebaseError(e)));
    }

    private saveProgress(silent?: boolean) {
        if (!this.firebaseReady || !this.firebaseDb || !this.currentUser) {
            if (!silent) this.setMessage("LOGIN FIRST TO SAVE");
            return;
        }
        if (!this.playerNode) {
            if (!silent) this.setMessage("START GAME BEFORE SAVE");
            return;
        }

        this.firebaseDb.collection("users")
            .doc(this.currentUser.uid)
            .collection("progress")
            .doc("main")
            .set({
                score: this.score,
                lives: this.lives,
                timer: this.timer,
                playerX: this.playerX,
                playerY: this.playerY,
                poweredUp: this.poweredUp,
                updatedAt: this.firebaseNamespace.firestore.FieldValue.serverTimestamp()
            })
            .then(() => {
                if (!silent) this.setMessage("PROGRESS SAVED");
            })
            .catch((e: any) => {
                if (!silent) this.setMessage(this.cleanFirebaseError(e));
                cc.warn("Failed to save progress", e);
            });
    }

    private restoreProgress() {
        if (!this.ensureFirebaseReady()) return;
        if (!this.currentUser) {
            this.showAccountPanel("LOGIN FIRST TO LOAD SAVE");
            return;
        }

        this.firebaseDb.collection("users")
            .doc(this.currentUser.uid)
            .collection("progress")
            .doc("main")
            .get()
            .then((doc: any) => {
                if (!doc.exists) {
                    this.showAccountPanel("NO CLOUD SAVE YET");
                    return;
                }

                const data = doc.data() || {};
                this.applyProgress(data);
            })
            .catch((e: any) => this.showAccountPanel(this.cleanFirebaseError(e)));
    }

    private applyProgress(data: any) {
        this.state = "ready";
        this.resetStats();
        this.buildLevel();

        this.score = Number(data.score) || 0;
        this.lives = Math.max(1, Number(data.lives) || 3);
        this.timer = Math.max(1, Number(data.timer) || 240);
        this.playerX = Number(data.playerX) || 130;
        this.playerY = Number(data.playerY) || -150;
        this.playerPrevY = this.playerY;
        this.poweredUp = data.poweredUp === true;

        if (this.poweredUp) this.resizePlayer(40, 66, 3.9);
        if (this.playerNode) this.playerNode.setPosition(this.playerX, this.playerY);
        this.updateCamera();
        this.updateHud();

        this.uiLayer.active = true;
        this.overlayLayer.active = true;
        this.overlayLayer.removeAllChildren();
        this.makeOverlayPanel("SAVE LOADED", this.firebaseStatusText(), [
            { text: "START GAME", action: () => this.beginPlay() },
            { text: "MENU", action: () => this.showMenu() }
        ]);
    }

    private ensureFirebaseReady(): boolean {
        if (this.firebaseReady) return true;
        this.loadFirebaseSdk();
        this.showAccountPanel("FIREBASE LOADING...");
        return false;
    }

    private firebaseStatusText(): string {
        const project = "webmario-3bb13";
        if (this.currentUser) return "LOGIN: " + this.shortEmail(this.currentUser.email || "PLAYER") + " | " + project;
        if (this.firebaseLoading) return "FIREBASE LOADING... | " + project;
        if (this.firebaseReady) return "GUEST MODE | " + project;
        return "FIREBASE NOT READY | " + project;
    }

    private shortEmail(email: string): string {
        if (!email) return "PLAYER";
        if (email.length <= 18) return email;
        return email.substr(0, 15) + "...";
    }

    private ask(label: string): string {
        if (typeof window === "undefined" || !window.prompt) return "";
        const value = window.prompt(label);
        return value ? value.trim() : "";
    }

    private cleanFirebaseError(error: any): string {
        const code = error && error.code ? String(error.code) : "";
        const raw = error && error.message ? String(error.message) : "FIREBASE ERROR";

        if (code === "auth/operation-not-allowed" || code === "auth/configuration-not-found") {
            return "ENABLE EMAIL/PASSWORD AUTH";
        }
        if (code === "auth/unauthorized-domain") return "ADD AUTHORIZED DOMAIN";
        if (code === "auth/email-already-in-use") return "EMAIL ALREADY IN USE";
        if (code === "auth/weak-password") return "WEAK PASSWORD";
        if (code === "auth/invalid-email") return "INVALID EMAIL";
        if (code === "auth/network-request-failed") return "NETWORK ERROR";

        const message = raw.replace("Firebase: ", "").replace(/\s*\([^\)]*\)\.?/g, "");
        return code ? code + " " + message : message;
    }

    private setMessage(text: string) {
        if (this.messageLabel) this.messageLabel.string = text;
        cc.log(text);
    }

    private formatDate(date: Date): string {
        return this.twoDigits(date.getMonth() + 1) + "/" +
            this.twoDigits(date.getDate()) + " " +
            this.twoDigits(date.getHours()) + ":" +
            this.twoDigits(date.getMinutes());
    }

    private twoDigits(value: number): string {
        return value < 10 ? "0" + value.toString() : value.toString();
    }

    private playerRect(): cc.Rect {
        return this.rectFor(this.playerX, this.playerY, this.playerWidth, this.playerHeight);
    }

    private rectFor(x: number, y: number, width: number, height: number): cc.Rect {
        return cc.rect(x - width / 2, y - height / 2, width, height);
    }

    private rectsOverlap(a: cc.Rect, b: cc.Rect): boolean {
        return a.xMin < b.xMax && a.xMax > b.xMin && a.yMin < b.yMax && a.yMax > b.yMin;
    }

    private makeRect(
        name: string,
        x: number,
        y: number,
        width: number,
        height: number,
        fill: cc.Color,
        stroke: cc.Color | null,
        parent: cc.Node
    ): cc.Node {
        const node = new cc.Node(name);
        node.parent = parent;
        node.setPosition(x, y);
        node.setContentSize(width, height);

        const g = node.addComponent(cc.Graphics);
        g.fillColor = fill;
        g.rect(-width / 2, -height / 2, width, height);
        g.fill();

        if (stroke) {
            g.strokeColor = stroke;
            g.lineWidth = 4;
            g.rect(-width / 2, -height / 2, width, height);
            g.stroke();
        }

        return node;
    }

    private makeLabel(
        name: string,
        text: string,
        x: number,
        y: number,
        size: number,
        color: cc.Color,
        parent: cc.Node
    ): cc.Label {
        const node = new cc.Node(name);
        node.parent = parent;
        node.setPosition(x, y);
        node.setContentSize(760, 52);

        const label = node.addComponent(cc.Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = Math.max(size + 6, 24);
        label.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;
        label.enableWrapText = true;
        node.color = color;
        return label;
    }
}
