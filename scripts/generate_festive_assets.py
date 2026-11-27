"""Generate original 3D-styled festive visual assets for CHOCOCANDY using Pillow."""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'images', 'festive')
os.makedirs(OUTPUT_DIR, exist_ok=True)


def draw_3d_metallic_balloon(draw, center_x, center_y, radius_x, radius_y, color_scheme='gold', rotation_deg=0):
    """Draw a realistic 3D metallic balloon with multi-layer specular highlights and shading."""
    # Create temporary image for smooth anti-aliased gradient
    scale = 2
    w = int((radius_x + 30) * 2 * scale)
    h = int((radius_y + 40) * 2 * scale)
    temp = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    t_draw = ImageDraw.Draw(temp)
    cx, cy = w // 2, int((radius_y + 15) * scale)
    rx, ry = int(radius_x * scale), int(radius_y * scale)

    # Base colors
    if color_scheme == 'gold':
        base_dark = (160, 110, 15)
        base_mid = (235, 175, 40)
        base_light = (255, 225, 120)
        specular = (255, 255, 230, 240)
    elif color_scheme == 'purple':
        base_dark = (60, 5, 95)
        base_mid = (120, 25, 185)
        base_light = (190, 85, 255)
        specular = (255, 220, 255, 240)
    else:  # rose
        base_dark = (150, 40, 90)
        base_mid = (225, 90, 150)
        base_light = (255, 180, 220)
        specular = (255, 240, 250, 240)

    # Shading rings from outside inward
    steps = 45
    for i in range(steps):
        t = i / steps
        cur_rx = int(rx * (1 - t * 0.45))
        cur_ry = int(ry * (1 - t * 0.45))
        # shift center towards light source (top-left)
        cur_cx = int(cx - (rx * 0.22 * t))
        cur_cy = int(cy - (ry * 0.25 * t))

        r = int(base_dark[0] + (base_light[0] - base_dark[0]) * (t ** 1.3))
        g = int(base_dark[1] + (base_light[1] - base_dark[1]) * (t ** 1.3))
        b = int(base_dark[2] + (base_light[2] - base_dark[2]) * (t ** 1.3))
        t_draw.ellipse(
            [cur_cx - cur_rx, cur_cy - cur_ry, cur_cx + cur_rx, cur_cy + cur_ry],
            fill=(r, g, b, 255),
        )

    # Primary specular reflection (intense crescent/oval)
    spec_rx = int(rx * 0.35)
    spec_ry = int(ry * 0.25)
    spec_cx = int(cx - rx * 0.32)
    spec_cy = int(cy - ry * 0.36)
    t_draw.ellipse(
        [spec_cx - spec_rx, spec_cy - spec_ry, spec_cx + spec_rx, spec_cy + spec_ry],
        fill=specular,
    )

    # Secondary softer highlight
    t_draw.ellipse(
        [spec_cx + int(rx * 0.1), spec_cy + int(ry * 0.1), spec_cx + int(rx * 0.3), spec_cy + int(ry * 0.25)],
        fill=(255, 255, 255, 140),
    )

    # Balloon knot at bottom
    knot_y = cy + ry - int(2 * scale)
    knot_w = int(10 * scale)
    knot_h = int(8 * scale)
    t_draw.polygon(
        [
            (cx - knot_w, knot_y + knot_h),
            (cx + knot_w, knot_y + knot_h),
            (cx + knot_w // 2, knot_y),
            (cx - knot_w // 2, knot_y),
        ],
        fill=base_dark + (255,),
    )

    # Downscale for crisp anti-aliasing
    temp = temp.resize((w // scale, h // scale), Image.Resampling.LANCZOS)
    if rotation_deg != 0:
        temp = temp.rotate(rotation_deg, resample=Image.Resampling.BICUBIC, expand=True)

    tw, th = temp.size
    draw.bitmap((center_x - tw // 2, center_y - th // 2), temp)


def draw_star(draw, cx, cy, size, color=(255, 215, 80, 230), points=4):
    """Draw a shining 4-point or 8-point sparkle star with central glow."""
    for r in range(size, 0, -2):
        alpha = int(color[3] * (1 - (r / size) ** 2))
        c = (color[0], color[1], color[2], alpha)
        # horizontal beam
        draw.line([cx - r, cy, cx + r, cy], fill=c, width=max(1, r // 4))
        # vertical beam
        draw.line([cx, cy - r, cx, cy + r], fill=c, width=max(1, r // 4))
        if points == 8 and r > 3:
            dr = int(r * 0.6)
            draw.line([cx - dr, cy - dr, cx + dr, cy + dr], fill=c, width=1)
            draw.line([cx - dr, cy + dr, cx + dr, cy - dr], fill=c, width=1)
    # bright core
    draw.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(255, 255, 255, 255))


def generate_hero_banner():
    """Generate high-resolution 1920x800 royal purple & metallic gold celebration scene."""
    w, h = 1920, 800
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))

    # 1. Base gradient: Royal purple (#1A0433) to vibrant celebration purple (#4B087A)
    for y in range(h):
        t = y / h
        # subtle curve
        t_curve = math.sin(t * math.pi * 0.5)
        r = int(26 + (75 - 26) * t_curve)
        g = int(4 + (8 - 4) * t_curve)
        b = int(51 + (122 - 51) * t_curve)
        for x in range(w):
            img.putpixel((x, y), (r, g, b, 255))

    # 2. Radial glow spots for depth
    glow_layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    g_draw = ImageDraw.Draw(glow_layer)

    # Magenta/violet glow center-right
    g_draw.ellipse([1100, 100, 1900, 750], fill=(168, 85, 247, 70))
    # Golden ambient glow bottom-right
    g_draw.ellipse([1300, 300, 2000, 850], fill=(255, 198, 41, 60))
    # Deep violet glow left
    g_draw.ellipse([0, 150, 700, 750], fill=(120, 30, 180, 50))
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(80))
    img = Image.alpha_composite(img, glow_layer)

    draw = ImageDraw.Draw(img)

    # 3. Gold sparkle dust and bokeh
    random.seed(42)
    for _ in range(140):
        sx = random.randint(30, w - 30)
        sy = random.randint(40, h - 120)
        sz = random.randint(3, 14)
        alpha = random.randint(120, 240)
        if random.random() > 0.4:
            draw_star(draw, sx, sy, sz, color=(255, 220, 90, alpha), points=random.choice([4, 8]))
        else:
            draw.ellipse([sx - sz // 2, sy - sz // 2, sx + sz // 2, sy + sz // 2], fill=(255, 215, 0, alpha // 2))

    # 4. Floating 3D metallic balloons right side (celebration cluster)
    balloons_data = [
        # (cx, cy, rx, ry, type, rot)
        (1680, 320, 110, 135, 'gold', 12),
        (1480, 260, 95, 115, 'gold', -10),
        (1820, 420, 85, 105, 'purple', 15),
        (1360, 380, 80, 100, 'rose', -8),
        (1580, 480, 120, 145, 'gold', 5),
        (1750, 200, 75, 90, 'gold', -15),
        # Left subtle cluster
        (180, 280, 75, 95, 'gold', -12),
        (280, 210, 60, 75, 'purple', 10),
        (120, 390, 85, 105, 'gold', 8),
    ]

    for cx, cy, rx, ry, col, rot in balloons_data:
        # Balloon string
        string_end_y = cy + ry + 160
        string_end_x = cx + int((string_end_y - cy) * 0.15)
        draw.line([cx, cy + ry, string_end_x, string_end_y], fill=(255, 215, 120, 90), width=2)
        draw_3d_metallic_balloon(draw, cx, cy, rx, ry, color_scheme=col, rotation_deg=rot)

    # 5. Bottom decorative gold metallic wave
    wave_layer = Image.new('RGBA', (w, 140), (0, 0, 0, 0))
    w_draw = ImageDraw.Draw(wave_layer)
    points_wave = [(0, 140)]
    for x in range(0, w + 1, 20):
        y = 50 + int(math.sin(x * 0.005) * 25 + math.cos(x * 0.01) * 15)
        points_wave.append((x, y))
    points_wave.append((w, 140))
    w_draw.polygon(points_wave, fill=(255, 198, 41, 190))
    # Gold highlight top rim of wave
    for i in range(len(points_wave) - 3):
        w_draw.line([points_wave[i + 1], points_wave[i + 2]], fill=(255, 235, 160, 255), width=3)
    img.paste(wave_layer, (0, h - 140), wave_layer)

    out_path = os.path.join(OUTPUT_DIR, 'hero_festive_original.png')
    img.save(out_path, 'PNG', optimize=True)
    print(f'Saved: {out_path}')
    return out_path


def generate_occasion_card(name, title_color, render_callback):
    """Generate 400x400 high-res celebration occasion card illustration."""
    size = 400
    img = Image.new('RGBA', (size, size), (255, 255, 255, 0))

    # Background card: soft pearlescent ivory gradient with 1.5px gold border
    card = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    c_draw = ImageDraw.Draw(card)
    radius = 28
    c_draw.rounded_rectangle([4, 4, size - 4, size - 4], radius=radius, fill=(253, 250, 255, 255), outline=(230, 190, 75, 220), width=3)

    # Soft radial glow inside card
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    g_draw = ImageDraw.Draw(glow)
    g_draw.ellipse([80, 60, size - 80, size - 80], fill=(245, 225, 255, 110))
    glow = glow.filter(ImageFilter.GaussianBlur(30))
    card = Image.alpha_composite(card, glow)

    draw = ImageDraw.Draw(card)
    render_callback(draw, size // 2, size // 2 - 10)

    out_path = os.path.join(OUTPUT_DIR, f'card_{name}_original.png')
    card.save(out_path, 'PNG', optimize=True)
    print(f'Saved: {out_path}')
    return out_path


def render_birthday(draw, cx, cy):
    # Cluster of 3D celebration balloons
    draw_3d_metallic_balloon(draw, cx - 45, cy - 25, 42, 52, 'gold', -10)
    draw_3d_metallic_balloon(draw, cx + 45, cy - 20, 38, 48, 'purple', 12)
    draw_3d_metallic_balloon(draw, cx, cy - 50, 48, 58, 'gold', 0)

    # Party cake/cupcake base
    cake_w, cake_h = 75, 45
    draw.rounded_rectangle([cx - cake_w // 2, cy + 30, cx + cake_w // 2, cy + 30 + cake_h], radius=10, fill=(75, 8, 122, 255), outline=(255, 198, 41, 240), width=2)
    # Icing layer
    draw.ellipse([cx - cake_w // 2 - 4, cy + 22, cx + cake_w // 2 + 4, cy + 42], fill=(255, 215, 140, 255))
    # Candle
    draw.rectangle([cx - 4, cy + 2, cx + 4, cy + 24], fill=(255, 255, 255, 255), outline=(255, 198, 41, 255))
    # Flame
    draw.ellipse([cx - 6, cy - 10, cx + 6, cy + 4], fill=(255, 160, 20, 255))
    draw.ellipse([cx - 3, cy - 6, cx + 3, cy + 2], fill=(255, 245, 180, 255))

    # Sparkles
    draw_star(draw, cx - 80, cy - 70, 10, (255, 200, 50, 240))
    draw_star(draw, cx + 85, cy - 65, 12, (255, 200, 50, 240))
    draw_star(draw, cx + 70, cy + 40, 8, (255, 200, 50, 200))


def render_bride(draw, cx, cy):
    # Intertwined 3D Metallic Gold Wedding Rings
    # Ring 1
    r_outer = 48
    r_inner = 34
    for r in range(r_outer, r_inner, -1):
        alpha = int(255 * ((r - r_inner) / (r_outer - r_inner)))
        c = (255, 200 + (r - r_inner) * 2, 45, 255)
        draw.ellipse([cx - 38 - r, cy - 15 - r, cx - 38 + r, cy - 15 + r], outline=c, width=1)
    # Ring 2 (intertwined)
    for r in range(r_outer, r_inner, -1):
        c = (255, 210 + (r - r_inner) * 2, 60, 255)
        draw.ellipse([cx + 38 - r, cy - 5 - r, cx + 38 + r, cy - 5 + r], outline=c, width=1)

    # Sparkling Diamond on Ring 1
    d_cx, d_cy = cx - 38, cy - 15 - r_outer
    draw.polygon([(d_cx, d_cy - 16), (d_cx + 12, d_cy), (d_cx, d_cy + 10), (d_cx - 12, d_cy)], fill=(255, 255, 255, 255), outline=(200, 230, 255, 255))
    draw_star(draw, d_cx, d_cy, 18, (255, 255, 255, 255), points=8)

    # Royal purple & gold ribbon bow at bottom
    draw.ellipse([cx - 45, cy + 35, cx - 10, cy + 65], fill=(75, 8, 122, 230), outline=(255, 198, 41, 240), width=2)
    draw.ellipse([cx + 10, cy + 35, cx + 45, cy + 65], fill=(75, 8, 122, 230), outline=(255, 198, 41, 240), width=2)
    draw.ellipse([cx - 12, cy + 42, cx + 12, cy + 62], fill=(255, 198, 41, 255))

    # Surrounding sparkles
    draw_star(draw, cx - 85, cy - 40, 11, (255, 215, 60, 240))
    draw_star(draw, cx + 90, cy - 45, 12, (255, 215, 60, 240))


def render_anniversary(draw, cx, cy):
    # Giant 3D Metallic Gold Heart Balloon
    # Left lobe, right lobe, bottom triangle
    h_scale = 1.3
    # Shaded heart layers
    draw_3d_metallic_balloon(draw, cx - 25, cy - 35, 42, 45, 'rose', 0)
    draw_3d_metallic_balloon(draw, cx + 25, cy - 35, 42, 45, 'rose', 0)
    draw_3d_metallic_balloon(draw, cx, cy - 5, 52, 55, 'gold', 0)

    # Ribbon wrap
    draw.line([cx - 45, cy, cx + 45, cy + 20], fill=(75, 8, 122, 230), width=5)
    draw.line([cx - 45, cy, cx + 45, cy + 20], fill=(255, 215, 80, 255), width=2)

    # Anniversary Number / Ring charm
    draw.ellipse([cx - 24, cy + 40, cx + 24, cy + 72], fill=(255, 198, 41, 255), outline=(160, 110, 15, 255), width=2)
    draw_star(draw, cx, cy + 56, 12, (255, 255, 255, 255), points=4)

    # Golden romantic stars
    draw_star(draw, cx - 75, cy - 65, 12, (255, 215, 60, 250))
    draw_star(draw, cx + 80, cy - 55, 14, (255, 215, 60, 250), points=8)
    draw_star(draw, cx - 85, cy + 30, 8, (255, 215, 60, 200))


def render_babyshower(draw, cx, cy):
    # Cute Pastel Lavender & Metallic Gold Balloons
    draw_3d_metallic_balloon(draw, cx - 40, cy - 35, 36, 46, 'purple', -12)
    draw_3d_metallic_balloon(draw, cx + 40, cy - 35, 36, 46, 'rose', 12)
    draw_3d_metallic_balloon(draw, cx, cy - 50, 42, 52, 'gold', 0)

    # Cute Baby Rattle with gold bells
    rattle_cx, rattle_cy = cx, cy + 35
    # Ring
    draw.ellipse([rattle_cx - 26, rattle_cy - 26, rattle_cx + 26, rattle_cy + 26], fill=(255, 230, 245, 255), outline=(255, 198, 41, 255), width=4)
    draw.ellipse([rattle_cx - 12, rattle_cy - 12, rattle_cx + 12, rattle_cy + 12], fill=(253, 250, 255, 255))
    # Handle
    draw.rectangle([rattle_cx - 4, rattle_cy + 24, rattle_cx + 4, rattle_cy + 52], fill=(255, 198, 41, 255), outline=(180, 130, 20, 255))
    # Bottom knob
    draw.ellipse([rattle_cx - 8, rattle_cy + 48, rattle_cx + 8, rattle_cy + 64], fill=(75, 8, 122, 255), outline=(255, 198, 41, 255), width=2)

    # Stars
    draw_star(draw, cx - 75, cy - 65, 10, (255, 200, 50, 240))
    draw_star(draw, cx + 75, cy - 65, 12, (255, 200, 50, 240))


if __name__ == '__main__':
    generate_hero_banner()
    generate_occasion_card('birthday', (255, 198, 41), render_birthday)
    generate_occasion_card('bride', (255, 198, 41), render_bride)
    generate_occasion_card('anniversary', (255, 198, 41), render_anniversary)
    generate_occasion_card('babyshower', (255, 198, 41), render_babyshower)
    print('All 5 original celebration visual assets created successfully!')
