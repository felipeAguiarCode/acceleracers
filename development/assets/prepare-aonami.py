"""Download the CC0 Watercraft Kit and package the harbor props for Aonami."""
from pathlib import Path
from kenney_glb import prepare_pack

ROOT = Path(__file__).resolve().parents[2]

if __name__ == "__main__":
    prepare_pack(
        ROOT / "development/output/aonami-assets/watercraft.zip",
        "kenney_watercraft_kit_0.zip",
        "149e303de27b7eeb7b6b6ae3471649175b6ff6ad8b8e4afc8fc4b47a6e2940bb",
        {"cargo": "ship-cargo-b", "tug": "boat-tug-a", "buoy": "buoy-flag"},
        ROOT / "dist/assets/environment",
        "aonami",
    )
