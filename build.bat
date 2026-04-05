@echo off
echo Building MedInfo System...

REM Create dist folder
if exist dist rmdir /s /q dist
mkdir dist

REM Copy frontend files
copy frontend\index.html dist\
copy frontend\style.css dist\
copy frontend\script.js dist\

REM Create admin subfolder
mkdir dist\admin
copy admin-dashboard\index.html dist\admin\
copy admin-dashboard\script.js dist\admin\

echo Build complete! Files in dist/
dir dist /s /b
