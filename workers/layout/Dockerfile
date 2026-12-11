FROM python:3.13-slim
WORKDIR /worker
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr-eng && rm -rf /var/lib/apt/lists/*
ENV TESSDATA_PREFIX=/usr/share/tesseract-ocr/5/tessdata
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY extract.py run.py cad_pdf.py ocr.py ./
USER 65534:65534
ENTRYPOINT ["python", "-u", "run.py"]
