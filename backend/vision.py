"""Basic roof photo analysis with OpenCV. Approximate and demonstrative only:
a photo has no real-world scale, so areas come from user-supplied dimensions."""
import cv2
import numpy as np


def analyze(src_path, out_path):
    img = cv2.imread(src_path)
    if img is None:
        raise ValueError("Could not read image")
    h, w = img.shape[:2]
    scale = 900 / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)))
        h, w = img.shape[:2]

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blur, 50, 150)
    edges = cv2.dilate(edges, np.ones((3, 3), np.uint8), iterations=1)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    img_area = h * w
    contours = sorted(contours, key=cv2.contourArea, reverse=True)

    overlay = img.copy()
    roof_fraction = 0.0
    if contours and cv2.contourArea(contours[0]) > 0.05 * img_area:
        roof_cnt = cv2.approxPolyDP(contours[0], 0.01 * cv2.arcLength(contours[0], True), True)
        roof_fraction = cv2.contourArea(roof_cnt) / img_area
        cv2.drawContours(overlay, [roof_cnt], -1, (60, 160, 40), 3)
        rest = contours[1:]
    else:
        rest = contours

    regions = 0
    for c in rest:
        a = cv2.contourArea(c)
        if 0.002 * img_area < a < 0.08 * img_area and regions < 12:  # candidate obstacle-sized regions
            x, y, bw, bh = cv2.boundingRect(c)
            cv2.rectangle(overlay, (x, y), (x + bw, y + bh), (40, 120, 240), 2)
            regions += 1

    mixed = cv2.addWeighted(overlay, 0.85, img, 0.15, 0)
    cv2.putText(mixed, "Approximate analysis - verify on site", (10, h - 12),
                cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.imwrite(out_path, mixed)
    return {"regions_detected": regions, "roof_fraction": round(roof_fraction, 3),
            "edge_density": round(float((edges > 0).mean()), 3), "width": w, "height": h}
