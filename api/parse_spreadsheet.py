import csv
import hashlib
import io
import json
import itertools
import os
import tempfile
import urllib.error
import urllib.request
from datetime import date, datetime
from email.parser import BytesParser
from email.policy import default
from http.server import BaseHTTPRequestHandler

MAX_UPLOAD_BYTES = 4 * 1024 * 1024
MAX_ROWS = 2500
MAX_COLUMNS = 40


def json_response(handler, status, payload):
    body = json.dumps(payload, default=str).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    handler.wfile.write(body)


def authenticate(token):
    base_url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    publishable_key = os.environ.get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "")
    if not base_url or not publishable_key:
        return False
    request = urllib.request.Request(
        base_url + "/auth/v1/user",
        headers={
            "apikey": publishable_key,
            "Authorization": "Bearer " + token,
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            return response.status == 200
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError):
        return False


def cell_value(value):
    if value is None:
        return None
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def clean_table(name, rows):
    cleaned = []
    for row in itertools.islice(rows, MAX_ROWS + 2):
        values = [cell_value(value) for value in list(row)[:MAX_COLUMNS]]
        if any(value not in (None, "") for value in values):
            cleaned.append(values)
    return {
        "name": name,
        "rows": cleaned,
        "truncated": len(cleaned) > MAX_ROWS + 1,
    }


def parse_csv(data):
    text = data.decode("utf-8-sig")
    sample = text[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\\t|")
    except csv.Error:
        dialect = csv.excel
    rows = list(csv.reader(io.StringIO(text), dialect))
    return [clean_table("CSV", rows)]


def parse_xlsx(data):
    from openpyxl import load_workbook
    workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    tables = []
    for sheet in workbook.worksheets:
        tables.append(clean_table(sheet.title, sheet.iter_rows(values_only=True)))
    workbook.close()
    return tables


def parse_numbers(data):
    from numbers_parser import Document
    with tempfile.NamedTemporaryFile(suffix=".numbers") as source:
        source.write(data)
        source.flush()
        document = Document(source.name)
        tables = []
        for sheet in document.sheets:
            for table in sheet.tables:
                rows = table.rows(values_only=True)
                tables.append(clean_table(sheet.name + " / " + table.name, rows))
        return tables


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", "0"))
        if content_length <= 0 or content_length > MAX_UPLOAD_BYTES:
            json_response(self, 413, {"error": "File must be smaller than 4 MB."})
            return

        auth_header = self.headers.get("Authorization", "")
        token = auth_header[7:] if auth_header.startswith("Bearer ") else ""
        if not token or not authenticate(token):
            json_response(self, 401, {"error": "Please sign in again before importing a spreadsheet."})
            return

        content_type = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in content_type:
            json_response(self, 400, {"error": "Upload a spreadsheet file."})
            return

        body = self.rfile.read(content_length)
        message = BytesParser(policy=default).parsebytes(
            ("Content-Type: " + content_type + "\r\nMIME-Version: 1.0\r\n\r\n").encode("ascii") + body
        )
        attachment = next((part for part in message.iter_parts() if part.get_filename()), None)
        if attachment is None:
            json_response(self, 400, {"error": "No spreadsheet file was found."})
            return

        filename = attachment.get_filename() or "spreadsheet"
        data = attachment.get_payload(decode=True) or b""
        if len(data) > MAX_UPLOAD_BYTES:
            json_response(self, 413, {"error": "File must be smaller than 4 MB."})
            return

        extension = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
        try:
            if extension == "csv":
                tables = parse_csv(data)
            elif extension == "xlsx":
                tables = parse_xlsx(data)
            elif extension == "numbers":
                tables = parse_numbers(data)
            else:
                json_response(self, 415, {"error": "Supported formats are .csv, .xlsx, and .numbers."})
                return
            if not tables:
                json_response(self, 422, {"error": "No tables with data were found in this file."})
                return
            json_response(self, 200, {"filename": filename, "file_hash": hashlib.sha256(data).hexdigest(), "tables": tables})
        except Exception:
            json_response(self, 422, {"error": "We couldn't read this spreadsheet. Check that it opens correctly in its original app and try again."})

    def log_message(self, format, *args):
        return
