@echo off
cd /d "%~dp0"
echo Starting castle viewer... open http://localhost:8080/
java src\CastleServer.java %*
