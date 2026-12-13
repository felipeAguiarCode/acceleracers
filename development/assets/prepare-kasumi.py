"""Download Kenney's two CC0 packs and embed the original palettes in the selected GLBs."""
from pathlib import Path
from kenney_glb import prepare_pack

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "development/output/kasumi-assets"
DESTINATION = ROOT / "dist/assets/environment"
PACKS = {
    "commercial": (
        "kenney_city-kit-commercial_2.1.zip",
        "f8b09b081c2bb88bcc126e2dec1cb40fd0dad7e7e591b6c26aaefe96fb35276b",
        {
            "tower-a": "building-skyscraper-a", "tower-b": "building-skyscraper-b",
            "tower-e": "building-skyscraper-e", "store-c": "building-c",
            "store-h": "building-h", "store-n": "building-n",
        },
    ),
    "industrial": (
        "kenney_city-kit-industrial_2.0.zip",
        "5b381164e5760f3830a2dbee43b972deee38b2a695d091b56e238ab2910c96d2",
        {
            "warehouse-b": "building-b", "warehouse-q": "building-q",
            "water-tower": "water-tower", "container-a": "shipping-container-a",
        },
    ),
}


def main():
    for pack_name, (filename, digest, models) in PACKS.items():
        prepare_pack(CACHE / f"{pack_name}.zip", filename, digest, models, DESTINATION, "kasumi")


if __name__ == "__main__":
    main()
