import unittest

from receipt_ocr import Line, parse_amount, parse_date, parse_receipt

# Positions of a real Yape screen, with made-up data.
YAPE = [
    Line("10:36 AM", 28, 21, 170, 50),
    Line("Yapeaste!", 58, 415, 263, 468),
    Line("Compartir", 520, 430, 660, 467),
    Line("S/8.40", 51, 492, 333, 591),
    Line("Maria Qui*", 58, 609, 258, 659),
    Line("05 ene. 2027 | 10:36 a. m.", 62, 671, 494, 706),
    Line("CÓDIGO DE SEGURIDAD", 61, 769, 301, 800),
    Line("3", 504, 768, 531, 804),
    Line("Nro. de celular", 60, 938, 248, 971),
    Line("*** *** 321", 511, 936, 660, 971),
    Line("Destino", 58, 992, 163, 1029),
    Line("Yape", 586, 994, 662, 1033),
    Line("Nro. de operación", 60, 1052, 289, 1088),
    Line("00012345", 524, 1053, 659, 1083),
    Line("S/", 499, 1307, 526, 1331, 0.72),
]


def replacing(old: str, *new: Line) -> list[Line]:
    return [line for line in YAPE if line.text != old] + list(new)


class ParseReceipt(unittest.TestCase):
    def test_reads_every_field(self):
        self.assertEqual(
            parse_receipt(YAPE),
            {
                "isReceipt": True,
                "provider": "YAPE",
                "amount": 8.4,
                "currency": "PEN",
                "recipientName": "Maria Qui*",
                "recipientPhoneDigits": "321",
                "operationNumber": "00012345",
                "transactionDate": "2027-01-05",
                "transactionStatus": "SUCCESS",
            },
        )

    def test_plin_with_labels(self):
        fields = [
            Line("Plin enviado", 5, 5, 90, 15), Line("S/ 15", 5, 24, 70, 36),
            Line("Destinatario", 5, 45, 80, 57), Line("Ana Ruiz", 100, 45, 180, 57),
            Line("Número de operación", 5, 65, 90, 77), Line("00123456", 100, 65, 180, 77),
        ]
        reading = parse_receipt(fields)
        self.assertEqual((reading["provider"], reading["amount"], reading["recipientName"], reading["operationNumber"]), ("PLIN", 15, "Ana Ruiz", "00123456"))
        self.assertIsNone(reading["transactionDate"])

    def test_other_images_are_not_receipts(self):
        for lines in ([], [Line("Foto del partido", 0, 0, 9, 9), Line("S/8", 0, 9, 9, 19)]):
            self.assertFalse(parse_receipt(lines)["isReceipt"])

    def test_leaves_out_what_it_cannot_trust(self):
        blurry = replacing("S/8.40", Line("S/8.40", 51, 492, 333, 591, 0.5))
        self.assertIsNone(parse_receipt(blurry)["amount"])
        self.assertIsNone(parse_receipt(blurry)["recipientName"])
        ambiguous = [*YAPE, Line("Otra Persona", 58, 640, 258, 665)]
        self.assertIsNone(parse_receipt(ambiguous)["recipientName"])

    def test_never_takes_another_number_as_the_operation(self):
        self.assertIsNone(parse_receipt(replacing("00012345"))["operationNumber"])

    def test_amounts(self):
        for text, amount in {"S/8": 8, "S/ 8.40": 8.4, "S/1,250.50": 1250.5}.items():
            self.assertEqual(parse_amount(text), amount)
        for text in ("S/", "8.40", "S/8,40", "S/8.401"):
            self.assertIsNone(parse_amount(text))

    def test_dates(self):
        self.assertEqual(parse_date("白22 set. 2026 | 1:58 p. m."), "2026-09-22")
        for text in ("31 feb. 2026", "22 xyz. 2026", "10:36 a. m."):
            self.assertIsNone(parse_date(text))


if __name__ == "__main__":
    unittest.main()
