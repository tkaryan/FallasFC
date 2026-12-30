"""Reads Yape receipts with local OCR: no image leaves this computer.

Prints the same JSON as `receiptReadingSchema` in packages/contracts. It only extracts data:
whether a payment is valid is decided by the backend rules.
"""

import json
import re
import sys
import time
import unicodedata
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

# Below this the text is treated as unreadable: a missing value goes to review, a wrong one may not.
MIN_CONFIDENCE = 0.8

MONTHS = {
    name: number
    for number, names in enumerate(
        ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set sep", "oct", "nov", "dic"], 1
    )
    for name in names.split()
}


@dataclass(frozen=True)
class Line:
    text: str
    left: float
    top: float
    right: float
    bottom: float
    confidence: float = 1.0

    @property
    def middle(self) -> float:
        return (self.top + self.bottom) / 2


def plain(text: str) -> str:
    """Lowercase and without accents, which the OCR often drops."""
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c)).lower()


def value_of(lines: list[Line], label: str) -> str | None:
    """The text beside a label or, when there is none, right below it."""
    found = next((line for line in lines if plain(line.text).startswith(label)), None)
    if not found:
        return None
    beside = [n for n in lines if n.left >= found.right and found.top < n.middle < found.bottom]
    if beside:
        return min(beside, key=lambda line: line.left).text
    height = found.bottom - found.top
    below = [n for n in lines if found.bottom <= n.middle < found.bottom + 1.5 * height]
    return min(below, key=lambda line: line.top).text if below else None


def parse_amount(text: str) -> float | None:
    match = re.fullmatch(r"s/\.?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?", plain(text).strip())
    if not match:
        return None
    return float(Decimal(match[1].replace(",", "") + (match[2] or "")))


def parse_date(text: str) -> str | None:
    match = re.search(r"(?<!\d)(\d{1,2})\s*([a-z]{3})[a-z]*\.?\s*(\d{4})(?!\d)", plain(text))
    if not match or match[2] not in MONTHS:
        return None
    try:
        return date(int(match[3]), MONTHS[match[2]], int(match[1])).isoformat()
    except ValueError:
        return None


def parse_receipt(all_lines: list[Line]) -> dict:
    lines = sorted((n for n in all_lines if n.confidence >= MIN_CONFIDENCE), key=lambda n: n.top)
    reading = {
        "isReceipt": False,
        "provider": None,
        "amount": None,
        "currency": None,
        "recipientName": None,
        "recipientPhoneDigits": None,
        "operationNumber": None,
        "transactionDate": None,
        "transactionStatus": "UNKNOWN",
    }
    title = next((n for n in lines if re.fullmatch(r"\W*yapeaste\W*", plain(n.text))), None)
    if not title:
        title = next((n for n in lines if re.fullmatch(r"\W*(plin enviado|plineaste|enviaste un plin)\W*", plain(n.text))), None)
        if not title:
            return reading
        card = [line for line in lines if line.top > title.top]
        amount = next((parse_amount(n.text) for n in card if parse_amount(n.text) is not None), None)
        number = value_of(card, "numero de operacion") or value_of(card, "nro. de operacion")
        return {**reading, "isReceipt": True, "provider": "PLIN", "transactionStatus": "SUCCESS",
                "amount": amount, "currency": "PEN" if amount is not None else None,
                "recipientName": value_of(card, "destinatario"),
                "operationNumber": number if number and re.fullmatch(r"\d{6,}", number) else None,
                "transactionDate": next((parse_date(n.text) for n in card if parse_date(n.text)), None)}
    reading |= {"isReceipt": True, "provider": "YAPE", "transactionStatus": "SUCCESS"}

    card = [line for line in lines if line.top > title.top]
    amount = next((n for n in card if parse_amount(n.text) is not None), None)
    dated = next((n for n in card if parse_date(n.text)), None)
    if amount:
        reading |= {"amount": parse_amount(amount.text), "currency": "PEN"}
    if dated:
        reading["transactionDate"] = parse_date(dated.text)
    if amount and dated:
        # Exactly one line belongs between both; with more, which one is the name is a guess.
        between = [n for n in card if amount.bottom <= n.middle <= dated.top]
        if len(between) == 1:
            reading["recipientName"] = between[0].text.strip()

    operation = re.sub(r"\s", "", value_of(card, "nro. de operacion") or "")
    if re.fullmatch(r"\d{6,}", operation):
        reading["operationNumber"] = operation
    phone = re.search(r"(\d{3})\s*$", value_of(card, "nro. de celular") or "")
    if phone:
        reading["recipientPhoneDigits"] = phone[1]
    return reading


def create_reader():
    """Loads the OCR once; the returned function reads one image (path or bytes)."""
    from rapidocr import RapidOCR

    engine = RapidOCR(params={"Global.log_level": "error"})

    def read(image) -> dict:
        result = engine(image)
        if result.boxes is None:
            return parse_receipt([])
        return parse_receipt(
            [
                Line(
                    text,
                    min(x for x, _ in box),
                    min(y for _, y in box),
                    max(x for x, _ in box),
                    max(y for _, y in box),
                    score,
                )
                for box, text, score in zip(result.boxes, result.txts, result.scores)
            ]
        )

    return read


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("Usage: python receipt_ocr.py <image> [<image> ...]")
    sys.stdout.reconfigure(encoding="utf-8")
    read = create_reader()
    if sys.argv[1:] == ['--stdin']:
        data = sys.stdin.buffer.read(5 * 1024 * 1024 + 1)
        if len(data) > 5 * 1024 * 1024:
            sys.exit(2)
        print(json.dumps(read(data), ensure_ascii=False))
        return
    if len(sys.argv) == 4 and sys.argv[1] == "--anonymize":
        # Draw only recognized, non-identifying fields onto a fresh image.
        # No original pixels, OCR text, personal data or metadata are copied.
        import cv2
        import numpy as np
        reading = read(sys.argv[2])
        canvas = np.full((160, 420, 3), 255, dtype=np.uint8)
        for i, field in enumerate(("provider", "amount", "currency", "transactionStatus")):
            cv2.putText(canvas, f"{field}: {reading[field]}", (12, 28 + 36*i),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 0, 0), 1, cv2.LINE_AA)
        with open(sys.argv[3], "xb") as destination:
            destination.write(cv2.imencode(".png", canvas)[1].tobytes())
        return
    for path in sys.argv[1:]:
        started = time.perf_counter()
        reading = read(path)
        print(f"{path} ({time.perf_counter() - started:.1f} s)")
        print(json.dumps(reading, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
