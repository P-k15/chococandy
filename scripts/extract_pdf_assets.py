import os
import fitz  # PyMuPDF
from PIL import Image

pdf_path = r"C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\.user_uploaded\media_1795444855642.pdf"
output_dir = r"C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\public\assets\images\festive"
os.makedirs(output_dir, exist_ok=True)

doc = fitz.open(pdf_path)
print(f"Total pages: {len(doc)}")

# 1. Render Page 1 and Page 2 at high DPI
zoom = 3.0  # 3x scale (~216 DPI)
mat = fitz.Matrix(zoom, zoom)

for page_idx in range(len(doc)):
    page = doc[page_idx]
    pix = page.get_pixmap(matrix=mat, alpha=False)
    page_img_path = os.path.join(output_dir, f"page_{page_idx + 1}_full.png")
    pix.save(page_img_path)
    print(f"Saved page {page_idx + 1} render: {page_img_path} ({pix.width}x{pix.height})")

# 2. Extract embedded images from Page 1 and Page 2
for page_idx in [0, 1]:
    page = doc[page_idx]
    image_list = page.get_images(full=True)
    print(f"Page {page_idx + 1} has {len(image_list)} embedded images.")
    for img_index, img in enumerate(image_list):
        xref = img[0]
        base_image = doc.extract_image(xref)
        image_bytes = base_image["image"]
        image_ext = base_image["ext"]
        img_filename = os.path.join(output_dir, f"p{page_idx + 1}_embedded_{img_index}_{xref}.{image_ext}")
        with open(img_filename, "wb") as f:
            f.write(image_bytes)
        print(f"  Extracted embedded image: {img_filename} ({base_image['width']}x{base_image['height']})")

print("Done extracting assets!")
