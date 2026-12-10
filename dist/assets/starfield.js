/*
    Starfield background
    Canvas recreation of the starry Discord hero background.

    - stars are grouped into clusters with empty gaps between them
    - brightness follows a power law (many dim stars, a few bright ones)
    - organic twinkle, occasional flares and a very slow drift
    - rare shooting stars
    - respects prefers-reduced-motion (renders a single static frame)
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
    const COLORS = ["255, 255, 255", "224, 231, 255", "190, 201, 255", "170, 186, 255"];

    const random = (min, max) => min + Math.random() * (max - min);
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let sparkles = [];
    let clusters = [];
    let meteors = [];
    let sprites = [];
    let rafId = 0;
    let resizeId = 0;
    let lastFrame = 0;
    let elapsed = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let parallax = 1;
    let meteorTimer = random(4, 9);

    function gaussian() {
        let u = 0;
        let v = 0;

        while (u === 0) {
            u = Math.random();
        }
        while (v === 0) {
            v = Math.random();
        }

        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    function makeSprite(color) {
        const size = 64;
        const sprite = document.createElement("canvas");
        sprite.width = size;
        sprite.height = size;

        const sctx = sprite.getContext("2d");
        const half = size / 2;
        const gradient = sctx.createRadialGradient(half, half, 0, half, half, half);
        gradient.addColorStop(0, `rgba(${color}, 1)`);
        gradient.addColorStop(0.3, `rgba(${color}, 0.5)`);
        gradient.addColorStop(0.62, `rgba(${color}, 0.1)`);
        gradient.addColorStop(1, `rgba(${color}, 0)`);

        sctx.fillStyle = gradient;
        sctx.fillRect(0, 0, size, size);

        return sprite;
    }

    function pickCluster() {
        const total = clusters.reduce((sum, cluster) => sum + cluster.strength, 0);
        let roll = Math.random() * total;

        for (const cluster of clusters) {
            roll -= cluster.strength;
            if (roll <= 0) {
                return cluster;
            }
        }

        return clusters[clusters.length - 1];
    }

    function build() {
        const count = Math.round(clamp((width * height) / 6500, 120, 420));

        clusters = [];
        const clusterCount = Math.round(random(4, 7));
        for (let i = 0; i < clusterCount; i += 1) {
            clusters.push({
                x: random(0.06, 0.94) * width,
                y: random(0.05, 0.95) * height,
                spread: random(0.04, 0.15) * Math.min(width, height),
                strength: random(0.5, 1.6),
            });
        }

        stars = [];
        for (let i = 0; i < count; i += 1) {
            const depth = random(0.25, 1);
            const magnitude = Math.pow(Math.random(), 2);
            const hero = Math.random() < 0.012;

            let x;
            let y;

            if (Math.random() < 0.58) {
                const cluster = pickCluster();
                x = cluster.x + gaussian() * cluster.spread;
                y = cluster.y + gaussian() * cluster.spread * 0.9;
            } else {
                x = Math.random() * width;
                y = Math.random() * height;
            }

            x = (x + width) % width;
            y = (y + height) % height;

            stars.push({
                x,
                y,
                radius: hero ? random(2, 2.8) : 0.4 + magnitude * 1.8,
                alpha: hero ? random(0.85, 1) : 0.28 + magnitude * 0.72,
                depth,
                phase: Math.random() * Math.PI * 2,
                twinkleSpeed: random(0.35, 1.9) * (0.65 + depth * 0.6),
                twinkleSpeed2: random(1.1, 2.9),
                swaySpeed: random(0.05, 0.2),
                swayAmplitude: random(1.5, 7) * (0.4 + depth * 0.9),
                driftSpeed: random(0.25, 1.1) * (0.5 + depth * 0.8),
                flare: 0,
                sprite: hero ? 0 : Math.floor(Math.random() * sprites.length),
                hero,
            });
        }

        sparkles = [];
        const sparkleCount = Math.max(4, Math.round(count * 0.045));
        for (let i = 0; i < sparkleCount; i += 1) {
            sparkles.push({
                x: Math.random() * width,
                y: Math.random() * height,
                length: random(5, 12),
                alpha: random(0.3, 0.75),
                phase: Math.random() * Math.PI * 2,
                twinkleSpeed: random(0.3, 0.9),
                depth: random(0.4, 1),
            });
        }
    }

    function spawnMeteor() {
        const direction = Math.random() < 0.5 ? -1 : 1;
        const angle = random(0.32, 0.9);
        const speed = random(0.55, 0.95) * Math.max(width, height);

        meteors.push({
            x: (direction > 0 ? random(-0.05, 0.75) : random(0.25, 1.05)) * width,
            y: random(-0.1, 0.4) * height,
            vx: Math.cos(angle) * speed * direction,
            vy: Math.sin(angle) * speed,
            life: 0,
            duration: random(0.75, 1.35),
            lineWidth: random(1.2, 2.2),
        });

    }

    function update(dt, animate) {
        if (!animate) {
            return;
        }

        for (const star of stars) {
            star.x += star.driftSpeed * 2.4 * dt;
            if (star.x > width + 6) {
                star.x -= width + 12;
            }

            star.flare *= Math.exp(-dt * 1.8);
            if (Math.random() < dt * 0.004) {
                star.flare = 1;
            }
        }

        meteorTimer -= dt;
        if (meteorTimer <= 0) {
            if (meteors.length < 2) {
                spawnMeteor();
            }
            meteorTimer = random(7, 18);
        }

        for (let i = meteors.length - 1; i >= 0; i -= 1) {
            const meteor = meteors[i];
            meteor.x += meteor.vx * dt;
            meteor.y += meteor.vy * dt;
            meteor.life += dt;

            const outOfBounds =
                meteor.x < -0.3 * width ||
                meteor.x > 1.3 * width ||
                meteor.y > 1.3 * height;

            if (meteor.life >= meteor.duration || outOfBounds) {
                meteors.splice(i, 1);
            }
        }
    }

    function draw(now) {
        const animate = !motionQuery.matches;
        const dt = lastFrame ? clamp((now - lastFrame) / 1000, 0, 0.05) : 0;
        lastFrame = now;
        elapsed += dt;

        update(dt, animate);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = "lighter";

        if (animate) {
            pointerX += (targetX - pointerX) * 0.05;
            pointerY += (targetY - pointerY) * 0.05;
        }

        for (const star of stars) {
            const sway = animate
                ? Math.sin(elapsed * star.swaySpeed + star.phase) * star.swayAmplitude
                : 0;
            const bob = animate
                ? Math.cos(elapsed * star.swaySpeed * 0.8 + star.phase) * star.swayAmplitude * 0.6
                : 0;
            const shimmer = animate
                ? Math.sin(elapsed * star.twinkleSpeed + star.phase) *
                  (0.7 + 0.3 * Math.sin(elapsed * star.twinkleSpeed2 + star.phase * 1.7))
                : 0.5;
            const twinkle = 0.62 + 0.38 * shimmer;
            const size = star.radius * 7 * (1 + star.flare * 0.55);

            ctx.globalAlpha = clamp(star.alpha * (twinkle + star.flare * 0.85), 0, 1);
            ctx.drawImage(
                sprites[star.sprite],
                star.x + pointerX * parallax * star.depth + sway - size / 2,
                star.y + pointerY * parallax * star.depth + bob - size / 2,
                size,
                size
            );
        }

        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255, 255, 255, 1)";
        ctx.lineCap = "butt";

        for (const sparkle of sparkles) {
            const twinkle = animate
                ? 0.45 + 0.55 * Math.sin(elapsed * sparkle.twinkleSpeed + sparkle.phase)
                : 0.9;
            const alpha = sparkle.alpha * twinkle * 0.55;

            if (alpha <= 0.02) {
                continue;
            }

            const x = sparkle.x + pointerX * parallax * sparkle.depth;
            const y = sparkle.y + pointerY * parallax * sparkle.depth;

            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.moveTo(x - sparkle.length, y);
            ctx.lineTo(x + sparkle.length, y);
            ctx.moveTo(x, y - sparkle.length);
            ctx.lineTo(x, y + sparkle.length);
            ctx.stroke();
        }

        ctx.lineCap = "round";

        for (const meteor of meteors) {
            const progress = clamp(meteor.life / meteor.duration, 0, 1);
            const fade = Math.pow(Math.sin(Math.PI * progress), 0.8);
            const tailTime = 0.1;
            const tailX = meteor.x - meteor.vx * tailTime;
            const tailY = meteor.y - meteor.vy * tailTime;

            const gradient = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
            gradient.addColorStop(0, `rgba(255, 255, 255, ${0.9 * fade})`);
            gradient.addColorStop(0.25, `rgba(200, 212, 255, ${0.45 * fade})`);
            gradient.addColorStop(1, "rgba(138, 148, 247, 0)");

            ctx.globalAlpha = 1;
            ctx.strokeStyle = gradient;
            ctx.lineWidth = meteor.lineWidth;
            ctx.beginPath();
            ctx.moveTo(meteor.x, meteor.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            const headSize = 12 * (0.6 + fade * 0.4);
            ctx.globalAlpha = fade;
            ctx.drawImage(sprites[0], meteor.x - headSize / 2, meteor.y - headSize / 2, headSize, headSize);
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
    }

    function frame(now) {
        draw(now);
        rafId = window.requestAnimationFrame(frame);
    }

    function start() {
        if (rafId || motionQuery.matches || !stars.length) {
            return;
        }
        lastFrame = 0;
        rafId = window.requestAnimationFrame(frame);
    }

    function stop() {
        if (!rafId) {
            return;
        }
        window.cancelAnimationFrame(rafId);
        rafId = 0;
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = canvas.clientWidth || window.innerWidth;
        height = canvas.clientHeight || window.innerHeight;

        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);

        meteors = [];
        build();
        draw(performance.now());
    }

    sprites = COLORS.map(makeSprite);
    resize();

    window.addEventListener(
        "resize",
        () => {
            window.cancelAnimationFrame(resizeId);
            resizeId = window.requestAnimationFrame(resize);
        },
        { passive: true }
    );

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        window.addEventListener(
            "pointermove",
            (event) => {
                targetX = (event.clientX / window.innerWidth - 0.5) * 22;
                targetY = (event.clientY / window.innerHeight - 0.5) * 22;
            },
            { passive: true }
        );

        document.addEventListener("pointerleave", () => {
            targetX = 0;
            targetY = 0;
        });
    } else {
        parallax = 0;
    }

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
            draw(performance.now());
            start();
        });
    }

    start();
})();
