@echo off
echo Starting local server for Listy...
echo Please leave this window open.

start http://localhost:8000
python -m http.server 8000
