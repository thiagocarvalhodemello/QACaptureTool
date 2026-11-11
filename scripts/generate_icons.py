import os
import math
from PIL import Image, ImageDraw

def create_bug_icon(size=256):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Scale helper
    s = size / 512.0
    
    # Rounded base shield
    margin = int(12 * s)
    radius = int(90 * s)
    # Background rounded rect
    draw.rounded_rectangle([margin, margin, size - margin, size - margin], radius=radius, fill=(13, 19, 31, 255), outline=(30, 41, 59, 255), width=max(1, int(4 * s)))
    
    # Precision target ring
    center = size / 2.0
    r_target = int(180 * s)
    draw.ellipse([center - r_target, center - r_target, center + r_target, center + r_target], outline=(16, 185, 129, 60), width=max(1, int(2 * s)))
    
    # Target ticks
    tick_len = int(24 * s)
    t_width = max(2, int(4 * s))
    draw.line([center, int(24 * s), center, int(24 * s + tick_len)], fill=(16, 185, 129, 220), width=t_width)
    draw.line([center, size - int(24 * s + tick_len), center, size - int(24 * s)], fill=(16, 185, 129, 220), width=t_width)
    draw.line([int(24 * s), center, int(24 * s + tick_len), center], fill=(16, 185, 129, 220), width=t_width)
    draw.line([size - int(24 * s + tick_len), center, size - int(24 * s), center], fill=(16, 185, 129, 220), width=t_width)
    
    # Insect Legs (6 QA probes)
    leg_color = (100, 116, 139, 255)
    leg_w = max(2, int(6 * s))
    
    # Front legs
    draw.line([(int(190 * s), int(200 * s)), (int(110 * s), int(180 * s)), (int(80 * s), int(210 * s))], fill=leg_color, width=leg_w, joint="curve")
    draw.line([(int(322 * s), int(200 * s)), (int(402 * s), int(180 * s)), (int(432 * s), int(210 * s))], fill=leg_color, width=leg_w, joint="curve")
    
    # Middle legs
    draw.line([(int(176 * s), int(270 * s)), (int(90 * s), int(280 * s)), (int(70 * s), int(330 * s))], fill=leg_color, width=leg_w, joint="curve")
    draw.line([(int(336 * s), int(270 * s)), (int(422 * s), int(280 * s)), (int(442 * s), int(330 * s))], fill=leg_color, width=leg_w, joint="curve")
    
    # Rear legs
    draw.line([(int(186 * s), int(350 * s)), (int(110 * s), int(390 * s)), (int(95 * s), int(440 * s))], fill=leg_color, width=leg_w, joint="curve")
    draw.line([(int(326 * s), int(350 * s)), (int(402 * s), int(390 * s)), (int(417 * s), int(440 * s))], fill=leg_color, width=leg_w, joint="curve")
    
    # Antennas
    ant_color = (56, 189, 248, 255)
    ant_w = max(2, int(5 * s))
    draw.line([(int(220 * s), int(140 * s)), (int(180 * s), int(100 * s)), (int(130 * s), int(90 * s))], fill=ant_color, width=ant_w)
    draw.line([(int(292 * s), int(140 * s)), (int(332 * s), int(100 * s)), (int(382 * s), int(90 * s))], fill=ant_color, width=ant_w)
    
    node_r = int(7 * s)
    draw.ellipse([int(130 * s - node_r), int(90 * s - node_r), int(130 * s + node_r), int(90 * s + node_r)], fill=(56, 189, 248, 255))
    draw.ellipse([int(382 * s - node_r), int(90 * s - node_r), int(382 * s + node_r), int(90 * s + node_r)], fill=(56, 189, 248, 255))
    
    # Head
    head_poly = [
        (int(212 * s), int(140 * s)),
        (int(235 * s), int(120 * s)),
        (int(277 * s), int(120 * s)),
        (int(300 * s), int(140 * s)),
        (int(290 * s), int(180 * s)),
        (int(222 * s), int(180 * s))
    ]
    draw.polygon(head_poly, fill=(30, 41, 59, 255), outline=(56, 189, 248, 255))
    
    # Red Optical Eyes
    eye_r = int(6 * s)
    draw.ellipse([int(232 * s - eye_r), int(146 * s - eye_r), int(232 * s + eye_r), int(146 * s + eye_r)], fill=(239, 68, 68, 255))
    draw.ellipse([int(280 * s - eye_r), int(146 * s - eye_r), int(280 * s + eye_r), int(146 * s + eye_r)], fill=(239, 68, 68, 255))
    
    # Thorax
    thorax_poly = [
        (int(212 * s), int(185 * s)),
        (int(300 * s), int(185 * s)),
        (int(324 * s), int(235 * s)),
        (int(188 * s), int(235 * s))
    ]
    draw.polygon(thorax_poly, fill=(15, 23, 42, 255), outline=(16, 185, 129, 255))
    
    # Abdomen Wings (Green Emerald Elytra)
    left_wing = [
        (int(250 * s), int(240 * s)),
        (int(178 * s), int(240 * s)),
        (int(165 * s), int(320 * s)),
        (int(185 * s), int(390 * s)),
        (int(250 * s), int(420 * s))
    ]
    draw.polygon(left_wing, fill=(16, 185, 129, 255), outline=(4, 120, 87, 255))
    
    right_wing = [
        (int(262 * s), int(240 * s)),
        (int(334 * s), int(240 * s)),
        (int(347 * s), int(320 * s)),
        (int(327 * s), int(390 * s)),
        (int(262 * s), int(420 * s))
    ]
    draw.polygon(right_wing, fill=(16, 185, 129, 255), outline=(4, 120, 87, 255))
    
    # Central Recording Core (Red pulsing target lens)
    core_cx = int(256 * s)
    core_cy = int(305 * s)
    core_r = int(26 * s)
    draw.ellipse([core_cx - core_r, core_cy - core_r, core_cx + core_r, core_cy + core_r], fill=(15, 23, 42, 255), outline=(56, 189, 248, 255), width=max(1, int(3 * s)))
    
    rec_r = int(18 * s)
    draw.ellipse([core_cx - rec_r, core_cy - rec_r, core_cx + rec_r, core_cy + rec_r], fill=(239, 68, 68, 255))
    
    shine_r = int(6 * s)
    draw.ellipse([core_cx - int(6 * s) - shine_r, core_cy - int(6 * s) - shine_r, core_cx - int(6 * s) + shine_r, core_cy - int(6 * s) + shine_r], fill=(255, 255, 255, 200))
    
    return img

if __name__ == "__main__":
    out_dir = r"C:\Development\QACaptureTool\assets\icons"
    os.makedirs(out_dir, exist_ok=True)
    
    # Generate 512, 256, 128, 64, 32, 16 PNGs
    sizes = [512, 256, 128, 64, 32, 16]
    images = []
    
    for sz in sizes:
        icon_img = create_bug_icon(sz)
        png_path = os.path.join(out_dir, f"icon-{sz}.png")
        icon_img.save(png_path, "PNG")
        print(f"Saved {png_path}")
        images.append(icon_img)
        
        if sz == 256:
            # Main app icon
            icon_img.save(os.path.join(out_dir, "icon.png"), "PNG")

    # Generate Windows .ico containing multiple sizes
    ico_path = os.path.join(out_dir, "icon.ico")
    images[1].save(
        ico_path, 
        format="ICO", 
        sizes=[(256, 256), (128, 128), (64, 64), (32, 32), (16, 16)]
    )
    print(f"Saved {ico_path}")
