from pathlib import Path
import xml.etree.ElementTree as ET

manifest_path = Path("android/app/src/main/AndroidManifest.xml")
if not manifest_path.exists():
    raise FileNotFoundError(f"No se encontró {manifest_path}")

ET.register_namespace("android", "http://schemas.android.com/apk/res/android")
tree = ET.parse(manifest_path)
root = tree.getroot()
ns = "{http://schemas.android.com/apk/res/android}"

required_permissions = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_BACKGROUND_LOCATION",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_LOCATION",
    "android.permission.WAKE_LOCK",
    "android.permission.POST_NOTIFICATIONS",
]

existing = {
    el.attrib.get(f"{ns}name")
    for el in root.findall("uses-permission")
}

for perm in required_permissions:
    if perm not in existing:
        el = ET.Element("uses-permission")
        el.set(f"{ns}name", perm)
        root.insert(0, el)

tree.write(manifest_path, encoding="utf-8", xml_declaration=True)
print("Permisos de ubicación en segundo plano inyectados en AndroidManifest.xml")
