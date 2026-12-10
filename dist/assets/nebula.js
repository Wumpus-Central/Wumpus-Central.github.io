/*
    Nebula background
    Procedural dust clouds rendered once into a small canvas and upscaled.
    Uses layered value noise (FBM) in the blurple palette with a soft
    diagonal dust lane. Static by design - no animation loop.
*/
(() => {
    "use strict";

    const canvas = document.querySelector(".nebulaCanvas");
    if (!canvas) {
        return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
        return;
    }

    const SEED = 0x51ed270b;
    const DOWNSCALE = 4;

    const DARK_BLURPLE = [71, 82, 196];
    const BLURPLE = [88, 101, 242];
    const LIGHT_BLURPLE = [138, 148, 247];

    let resizeId = 0;

    function mulberry32(seed) {
        let a = seed;

        return () => {
            a |= 0;
            a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function makeNoise(random) {
        const size = 256;
        const mask = size - 1;
        const grid = new Float32Array(size * size);

        for (let i = 0; i < grid.length; i += 1) {
            grid[i] = random();
        }

        const smooth = (t) => t * t * (3 - 2 * t);
        const valueAt = (x, y) => grid[(y & mask) * size + (x & mask)];

        return (x, y) => {
            const x0 = Math.floor(x);
            const y0 = Math.floor(y);
            const tx = smooth(x - x0);
            const ty = smooth(y - y0);

            const top = valueAt(x0, y0) + (valueAt(x0 + 1, y0) - valueAt(x0, y0)) * tx;
            const bottom = valueAt(x0, y0 + 1) + (valueAt(x0 + 1, y0 + 1) - valueAt(x0, y0 + 1)) * tx;

            return top + (bottom - top) * ty;
        };
    }

    function fbm(noise, x, y) {
        let value = 0;
        let amplitude = 0.5;
        let frequency = 1;

        for (let octave = 0; octave < 4; octave += 1) {
            value += noise(x * frequency, y * frequency) * amplitude;
            frequency *= 2.07;
            amplitude *= 0.5;
        }

        return value / 0.9375;
    }

    function ridgedFbm(noise, x, y) {
        let value = 0;
        let amplitude = 0.5;
        let frequency = 1;
        let norm = 0;

        for (let octave = 0; octave < 4; octave += 1) {
            const n = noise(x * frequency, y * frequency);
            value += (1 - Math.abs(2 * n - 1)) * amplitude;
            norm += amplitude;
            frequency *= 2.03;
            amplitude *= 0.5;
        }

        return value / norm;
    }

    function smoothstep(edge0, edge1, x) {
        const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    }

    const mix = (from, to, t) => from + (to - from) * t;

    function render() {
        let width = Math.max(96, Math.round((canvas.clientWidth || window.innerWidth) / DOWNSCALE));
        let height = Math.max(64, Math.round((canvas.clientHeight || window.innerHeight) / DOWNSCALE));

        // Keep the noise field cheap to generate on very large screens.
        const maxWidth = 480;
        if (width > maxWidth) {
            const scale = maxWidth / width;
            width = maxWidth;
            height = Math.max(64, Math.round(height * scale));
        }

        canvas.width = width;
        canvas.height = height;

        const random = mulberry32(SEED);
        const noise = makeNoise(random);
        const frame = ctx.createImageData(width, height);
        const data = frame.data;

        const aspect = width / height;
        const angle = -0.61;
        const cosAngle = Math.cos(angle);
        const sinAngle = Math.sin(angle);

        for (let y = 0; y < height; y += 1) {
            const v = y / height;

            for (let x = 0; x < width; x += 1) {
                const u = x / width;
                const index = (y * width + x) * 4;

                // Rotate the noise field so it stretches along the dust lane.
                const px = (u - 0.5) * aspect;
                const py = v - 0.5;
                const rx = px * cosAngle - py * sinAngle;
                const ry = px * sinAngle + py * cosAngle;
                const nx = rx * 1.6 + 3.1;
                const ny = ry * 3.4 + 1.7;

                // Domain warping gives the clouds an organic, swirled shape.
                const warpX = fbm(noise, nx * 0.55, ny * 0.55) - 0.5;
                const warpY = fbm(noise, nx * 0.55 + 4.3, ny * 0.55 + 2.1) - 0.5;

                const cloudNoise = fbm(noise, nx + warpX * 3.2, ny + warpY * 3.2);
                const filament = ridgedFbm(noise, nx * 1.7 + warpX * 2.4, ny * 1.7 + warpY * 2.4);
                const mask = smoothstep(0.38, 0.78, fbm(noise, nx * 0.32 + 9.1, ny * 0.32 + 0.7));

                // Soft diagonal dust lane, from lower-left to upper-right.
                const laneDistance = (v - (0.86 - 0.7 * u)) / 0.42;
                const lane = Math.exp(-laneDistance * laneDistance);

                let density =
                    smoothstep(0.52, 0.8, cloudNoise) * 0.65 +
                    smoothstep(0.56, 0.86, filament) * 0.55;
                density *= mask;
                density *= 0.5 + 0.5 * lane;
                density = Math.min(1, density);

                if (density <= 0.001) {
                    data[index + 3] = 0;
                    continue;
                }

                const tint = Math.min(1, Math.pow(density, 1.5));
                let red;
                let green;
                let blue;

                if (tint < 0.5) {
                    const t = tint / 0.5;
                    red = mix(DARK_BLURPLE[0], BLURPLE[0], t);
                    green = mix(DARK_BLURPLE[1], BLURPLE[1], t);
                    blue = mix(DARK_BLURPLE[2], BLURPLE[2], t);
                } else {
                    const t = (tint - 0.5) / 0.5;
                    red = mix(BLURPLE[0], LIGHT_BLURPLE[0], t);
                    green = mix(BLURPLE[1], LIGHT_BLURPLE[1], t);
                    blue = mix(BLURPLE[2], LIGHT_BLURPLE[2], t);
                }

                data[index] = red;
                data[index + 1] = green;
                data[index + 2] = blue;
                data[index + 3] = density * 165;
            }
        }

        ctx.putImageData(frame, 0, 0);
    }

    render();

    window.addEventListener(
        "resize",
        () => {
            window.cancelAnimationFrame(resizeId);
            resizeId = window.requestAnimationFrame(render);
        },
        { passive: true }
    );
})();
