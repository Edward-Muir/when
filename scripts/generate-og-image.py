#!/usr/bin/env python3
"""Generate OG image for social sharing (1200x630px).

Rerun this whenever assets/icon/icon-master.jpg changes, and bump the ?v= on og:image and
twitter:image in public/index.html: sites that preview links cache the image by its URL.
"""

from PIL import Image

# Dimensions for OG image
WIDTH = 1200
HEIGHT = 630

# The painting's own corner colour, as in generate-icons.js (#030c1d)
BACKGROUND = (3, 12, 29)
# Width in px of the fade on each side of the painting
FADE = 150

# Paths
LOGO_PATH = "assets/icon/icon-master.jpg"
OUTPUT_PATH = "public/og-image.png"

def main():
    # Load logo
    logo = Image.open(LOGO_PATH).convert("RGB")
    # The master painting is 1024px square; fit it to the card's height.
    if logo.height > HEIGHT:
        logo = logo.resize((HEIGHT, HEIGHT), Image.LANCZOS)

    # Fade the painting's left and right edges into the flat background, so there is no seam
    fade = Image.new("L", (logo.width, 1), 255)
    for x in range(FADE):
        alpha = round(255 * x / FADE)
        fade.putpixel((x, 0), alpha)
        fade.putpixel((logo.width - 1 - x, 0), alpha)
    fade = fade.resize(logo.size)

    # Centre the painting on the background
    og_image = Image.new("RGB", (WIDTH, HEIGHT), BACKGROUND)
    position = ((WIDTH - logo.width) // 2, (HEIGHT - logo.height) // 2)
    og_image.paste(logo, position, fade)

    # Save
    og_image.save(OUTPUT_PATH, "PNG")
    print(f"Generated {OUTPUT_PATH} ({WIDTH}x{HEIGHT})")

if __name__ == "__main__":
    main()
