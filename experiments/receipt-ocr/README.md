# Lectura local de comprobantes (experimento)

Lee capturas de Yape con OCR en esta máquina: ninguna imagen sale del equipo. Devuelve el mismo JSON que `receiptReadingSchema` y no decide si un pago es válido. **No está conectado a la API.**

## Uso

Desde esta carpeta, con Python 3.11:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python receipt_ocr.py ..\..\apps\api\test-receipts\yape-ficticio.png
.venv\Scripts\python -m unittest
```

El entorno ocupa unos 330 MB. Los modelos vienen incluidos en el paquete.

## Límites

- Solo reconoce la pantalla "¡Yapeaste!". Plin y los bancos necesitan sus propias reglas.
- Lo que no se lee con claridad queda en `null`, para que pase a revisión manual.
- Leer bien una captura no prueba que sea auténtica: puede estar editada.
