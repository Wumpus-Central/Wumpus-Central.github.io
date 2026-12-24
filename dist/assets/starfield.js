/*
    Abstract Blurple Cosmos Starfield
    Lightweight, GPU-friendly cosmic sky:
    - galactic band + organic star clusters with dark voids
    - crisp pinpoint star sprites (no blurry blobs)
    - smooth curved 4-point diamond glints (Discord motif)
    - rare, sleek shooting stars
    - capped at ~30fps, pauses when hidden, respects prefers-reduced-motion
*/
(() => {
    "use strict";

    const canvas = document.querySelector(".starfieldCanvas");
    if (!canvas) {
        return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
        return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const FRAME_INTERVAL = 1000 / 30;
    const COLORS = [
        "255, 255, 255",
        "226, 232, 255",
        "192, 204, 255",
        "212, 196, 255",
        "255, 232, 198",
    ];
    const WARM_INDEX = COLORS.length - 1;

    const random = (min, max) => min + Math.random() * (max - min);
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let glints = [];
    let meteors = [];
    let dotSprites = [];
    let glintSprite = null;
    let rafId = 0;
    let resizeId = 0;
    let lastTick = 0;
    let elapsed = 0;
    let meteorTimer = random(5, 11);

    function gaussian() {
        let u = 0;
        let v = 0;
        while (u === 0) u = Math.random();
        while (v === 0) v = Math.random();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    // Crisp pinpoint star core with a tight, clean halo.
    function makeDotSprite(color) {
        const size = 32;
        const sprite = document.createElement("canvas");
        sprite.width = size;
        sprite.height = size;

        const sctx = sprite.getContext("2d");
        const half = size / 2;
        const gradient = sctx.createRadialGradient(half, half, 0, half, half, half);
        gradient.addColorStop(0, `rgba(${color}, 1)`);
        gradient.addColorStop(0.18, `rgba(${color}, 0.85)`);
        gradient.addColorStop(0.42, `rgba(${color}, 0.22)`);
        gradient.addColorStop(1, `rgba(${color}, 0)`);

        sctx.fillStyle = gradient;
        sctx.fillRect(0, 0, size, size);
        return sprite;
    }

    // Curved 4-point diamond star (Discord-style sparkle) with soft center glow.
    function makeGlintSprite() {
        const size = 64;
        const sprite = document.createElement("canvas");
        sprite.width = size;
        sprite.height = size;

        const sctx = sprite.getContext("2d");
        const c = size / 2;

        // Soft ambient glow behind the star
        const glow = sctx.createRadialGradient(c, c, 0, c, c, c * 0.65);
        glow.addColorStop(0, "rgba(218, 226, 255, 0.7)");
        glow.addColorStop(0.35, "rgba(138, 148, 247, 0.22)");
        glow.addColorStop(1, "rgba(88, 101, 242, 0)");
        sctx.fillStyle = glow;
        sctx.fillRect(0, 0, size, size);

        // Curved 4-point astroid silhouette
        const outer = c * 0.82;
        const inner = c * 0.14;
        sctx.fillStyle = "rgba(255, 255, 255, 0.96)";
        sctx.beginPath();
        sctx.moveTo(c, c - outer);
        sctx.quadraticCurveTo(c + inner * 0.35, c - inner * 0.35, c + outer, c);
        sctx.quadraticCurveTo(c + inner * 0.35, c + inner * 0.35, c, c + outer);
        sctx.quadraticCurveTo(c - inner * 0.35, c + inner * 0.35, c - outer, c);
        sctx.quadraticCurveTo(c - inner * 0.35, c - inner * 0.35, c, c - outer);
        sctx.closePath();
        sctx.fill();

        return sprite;
    }

    function build() {
        const area = width * height;
        const count = Math.round(clamp(area / 5200, 95, 320));

        // Pick a few organic star clusters along the diagonal galactic band.
        const clusters = [];
        const clusterCount = 5;
        for (let i = 0; i < clusterCount; i += 1) {
            const t = random(0.08, 0.92);
            const bandY = 0.85 - 0.68 * t + gaussian() * 0.11;
            clusters.push({
                x: t * width,
                y: clamp(bandY, 0.06, 0.94) * height,
                spread: random(0.05, 0.13) * Math.min(width, height),
            });
        }

        stars = [];
        for (let i = 0; i < count; i += 1) {
            const roll = Math.random();
            let x;
            let y;

            if (roll < 0.42) {
                // Galactic band distribution (lower-left to upper-right)
                const t = Math.random();
                const offset = gaussian() * 0.18;
                x = t * width;
                y = (0.86 - 0.7 * t + offset) * height;
            } else if (roll < 0.72) {
                // Star cluster
                const cluster = clusters[Math.floor(Math.random() * clusters.length)];
                x = cluster.x + gaussian() * cluster.spread;
                y = cluster.y + gaussian() * cluster.spread * 0.85;
            } else {
                // Deep background field
                x = Math.random() * width;
                y = Math.random() * height;
            }

            x = ((x % width) + width) % width;
            y = ((y % height) + height) % height;

            const depth = random(0.2, 1);
            const power = Math.pow(Math.random(), 2.4);
            const size = 2.6 + power * 6.5;

            stars.push({
                x,
                y,
                size,
                alpha: 0.24 + power * 0.72,
                depth,
                phase: Math.random() * Math.PI * 2,
                twinkleSpeed: random(0.45, 1.8),
                driftSpeed: random(0.18, 0.75) * (0.4 + depth * 0.6),
                sprite: Math.random() < 0.055
                    ? WARM_INDEX
                    : Math.floor(Math.random() * WARM_INDEX),
            });
        }

        // A handful of curved 4-point focal stars positioned away from dead-center.
        glints = [];
        const glintCount = Math.round(clamp(area / 110000, 5, 11));
        for (let i = 0; i < glintCount; i += 1) {
            let gx = Math.random() * width;
            let gy = Math.random() * height;

            // Keep hero glints mostly framing the card rather than hidden behind it.
            const dx = Math.abs(gx / width - 0.5);
            const dy = Math.abs(gy / height - 0.5);
            if (dx < 0.22 && dy < 0.22) {
                gy = gy < height * 0.5 ? random(0.06, 0.22) * height : random(0.78, 0.94) * height;
            }

            glints.push({
                x: gx,
                y: gy,
                size: random(11, 20),
                alpha: random(0.42, 0.82),
                phase: Math.random() * Math.PI * 2,
                speed: random(0.4, 0.95),
            });
        }
    }

    function spawnMeteor() {
        const direction = Math.random() < 0.5 ? -1 : 1;
        const angle = random(0.35, 0.78);
        const speed = random(0.55, 0.9) * Math.max(width, height);

        meteors.push({
            x: (direction > 0 ? random(0.0, 0.65) : random(0.35, 1.0)) * width,
            y: random(-0.05, 0.35) * height,
            vx: Math.cos(angle) * speed * direction,
            vy: Math.sin(angle) * speed,
            life: 0,
            duration: random(0.65, 1.1),
            lineWidth: random(1.1, 1.7),
        });
    }

    function update(dt, animate) {
        if (!animate) {
            return;
        }

        for (let i = 0; i < stars.length; i += 1) {
            const star = stars[i];
            star.x += star.driftSpeed * 1.8 * dt;
            if (star.x > width + 6) {
                star.x -= width + 12;
            }
        }

        meteorTimer -= dt;
        if (meteorTimer <= 0) {
            if (meteors.length < 1) {
                spawnMeteor();
            }
            meteorTimer = random(8, 16);
        }

        for (let i = meteors.length - 1; i >= 0; i -= 1) {
            const meteor = meteors[i];
            meteor.x += meteor.vx * dt;
            meteor.y += meteor.vy * dt;
            meteor.life += dt;

            const out =
                meteor.x < -0.25 * width ||
                meteor.x > 1.25 * width ||
                meteor.y > 1.25 * height;

            if (meteor.life >= meteor.duration || out) {
                meteors.splice(i, 1);
            }
        }
    }

    function draw(dt, animate) {
        elapsed += dt;
        update(dt, animate);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = "lighter";

        for (let i = 0; i < stars.length; i += 1) {
            const star = stars[i];
            const twinkle = animate
                ? 0.62 + 0.38 * Math.sin(elapsed * star.twinkleSpeed + star.phase)
                : 0.85;
            const half = star.size * 0.5;

            ctx.globalAlpha = star.alpha * twinkle;
            ctx.drawImage(dotSprites[star.sprite], star.x - half, star.y - half, star.size, star.size);
        }

        for (let i = 0; i < glints.length; i += 1) {
            const glint = glints[i];
            const pulse = animate
                ? 0.52 + 0.48 * Math.sin(elapsed * glint.speed + glint.phase)
                : 0.85;
            const size = glint.size * (0.88 + 0.16 * pulse);
            const half = size * 0.5;

            ctx.globalAlpha = glint.alpha * pulse;
            ctx.drawImage(glintSprite, glint.x - half, glint.y - half, size, size);
        }

        if (meteors.length) {
            ctx.lineCap = "round";
            for (let i = 0; i < meteors.length; i += 1) {
                const meteor = meteors[i];
                const progress = clamp(meteor.life / meteor.duration, 0, 1);
                const fade = Math.pow(Math.sin(Math.PI * progress), 0.75);
                const tailTime = 0.085;
                const tailX = meteor.x - meteor.vx * tailTime;
                const tailY = meteor.y - meteor.vy * tailTime;

                const gradient = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
                gradient.addColorStop(0, `rgba(255, 255, 255, ${0.9 * fade})`);
                gradient.addColorStop(0.3, `rgba(196, 208, 255, ${0.42 * fade})`);
                gradient.addColorStop(1, "rgba(88, 101, 242, 0)");

                ctx.globalAlpha = 1;
                ctx.strokeStyle = gradient;
                ctx.lineWidth = meteor.lineWidth;
                ctx.beginPath();
                ctx.moveTo(meteor.x, meteor.y);
                ctx.lineTo(tailX, tailY);
                ctx.stroke();

                const headSize = 8 * (0.65 + fade * 0.35);
                ctx.globalAlpha = fade;
                ctx.drawImage(dotSprites[0], meteor.x - headSize * 0.5, meteor.y - headSize * 0.5, headSize, headSize);
            }
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
    }

    function frame(now) {
        rafId = window.requestAnimationFrame(frame);

        if (lastTick && now - lastTick < FRAME_INTERVAL) {
            return;
        }

        const dt = lastTick ? clamp((now - lastTick) / 1000, 0, 0.08) : 0;
        lastTick = now;
        draw(dt, true);
    }

    function start() {
        if (rafId || motionQuery.matches || !stars.length) {
            return;
        }
        lastTick = 0;
        rafId = window.requestAnimationFrame(frame);
    }

    function stop() {
        if (!rafId) {
            return;
        }
        window.cancelAnimationFrame(rafId);
        rafId = 0;
    }

    function resize(force) {
        const nextWidth = canvas.clientWidth || window.innerWidth;
        const nextHeight = canvas.clientHeight || window.innerHeight;

        // Ignore minor mobile toolbar height shifts to avoid flashing the sky.
        if (!force && width && Math.abs(nextWidth - width) < 2 && Math.abs(nextHeight - height) < 80) {
            return;
        }

        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = nextWidth;
        height = nextHeight;

        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);

        meteors = [];
        build();
        draw(0, !motionQuery.matches);
    }

    dotSprites = COLORS.map(makeDotSprite);
    glintSprite = makeGlintSprite();
    resize(true);

    window.addEventListener(
        "resize",
        () => {
            window.cancelAnimationFrame(resizeId);
            resizeId = window.requestAnimationFrame(() => resize(false));
        },
        { passive: true }
    );

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            stop();
        } else {
            start();
        }
    });

    if (typeof motionQuery.addEventListener === "function") {
        motionQuery.addEventListener("change", () => {
            stop();
            elapsed = 0;
            meteors = [];
            draw(0, !motionQuery.matches);
            start();
        });
    }

    start();
})();
