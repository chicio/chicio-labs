import { CanvasTexture, SRGBColorSpace } from "three/webgpu";

// A seeded matte painting keeps the distant city stable along the guided camera path.
export function skyline() {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1152;
    const c = canvas.getContext("2d")!;
    let seed = 714;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const sky = c.createRadialGradient(1024, 680, 20, 1024, 680, 1160);
    sky.addColorStop(0, "#578f8d");
    sky.addColorStop(0.52, "#204356");
    sky.addColorStop(1, "#040e17");
    c.fillStyle = sky;
    c.fillRect(0, 0, 2048, 1152);
    for (let layer = 0; layer < 4; layer++) {
        for (let x = 0; x < 2048; x += 25 + rand() * 55) {
            const height = Math.pow(Math.abs(x - 1024) / 1024, 1.3) * 680 + rand() * 180 - layer * 110;
            const top = 850 - height;
            const width = 30 + rand() * 110;
            c.fillStyle = ["#244355", "#172f3d", "#0f222f", "#061521"][layer];
            c.fillRect(x, top, width, 1100);
            c.fillRect(x + 6, top - 12, width * 0.45, 12);
            const mast = rand() * 112;
            c.fillRect(x + 10, top - mast, 4, mast);
            c.fillStyle = "#fe5141";
            if (rand() > 0.66) {
                c.fillRect(x + 10, top - mast, 3, 3);
            }
            for (let y = top + 20; y < 1020; y += 13) {
                for (let u = x + 6; u < x + width - 6; u += 10) {
                    c.fillStyle = rand() > 0.88 ? "#d2daae88" : "#7adbe419";
                    if (rand() > 0.55) {
                        c.fillRect(u, y, 5, 3);
                    }
                }
            }
        }
    }
    const mist = c.createLinearGradient(0, 420, 0, 1152);
    mist.addColorStop(0, "#499e9a00");
    mist.addColorStop(0.7, "#387d8159");
    mist.addColorStop(1, "#040a14");
    c.fillStyle = mist;
    c.fillRect(0, 420, 2048, 732);
    c.strokeStyle = "#acdffa20";
    for (let i = 0; i < 3200; i++) {
        const x = rand() * 2048,
            y = rand() * 1152;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 3, y + rand() * 28);
        c.stroke();
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}
