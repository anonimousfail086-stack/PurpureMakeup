#!/bin/bash
echo "Iniciando servidor local..."
cd "$(dirname "$0")"
python3 -m http.server 8000
