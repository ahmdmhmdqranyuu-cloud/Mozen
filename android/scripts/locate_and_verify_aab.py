#!/usr/bin/env python3
"""
Locates a built Android App Bundle (.aab) from Gradle's bundle output directory,
validates its structural integrity, DEX bytecode, manifest, drawable resources,
bundled React webapp, and offline MP3 audio assets, optionally verifies its
JAR/signing certificate via jarsigner, and stages a Play-ready .aab artifact.
"""

import argparse
import hashlib
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile


def sha256_file(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def read_gradle_version_name(build_gradle: pathlib.Path) -> str:
    if build_gradle.is_file():
        m = re.search(r'versionName\s+["\']([^"\']+)["\']', build_gradle.read_text(encoding="utf-8"))
        if m:
            return m.group(1).strip()
    return "2.3.0"


def locate_aab(bundle_root: pathlib.Path, variant: str) -> pathlib.Path:
    variant_dir = bundle_root / variant
    candidates: list[pathlib.Path] = []

    if variant_dir.is_dir():
        candidates.extend(sorted(variant_dir.rglob("*.aab")))

    if not candidates and bundle_root.is_dir():
        for p in sorted(bundle_root.rglob("*.aab")):
            if variant.lower() in str(p).lower():
                candidates.append(p)

    valid = [p for p in candidates if p.is_file() and p.stat().st_size > 0]
    if not valid:
        found_debug = [str(p) for p in bundle_root.rglob("*")] if bundle_root.exists() else []
        raise FileNotFoundError(
            f"No non-empty {variant} AAB found under {bundle_root}. Found entries: {found_debug[:30]}"
        )

    valid.sort(key=lambda p: p.stat().st_size, reverse=True)
    return valid[0]


def validate_aab_archive(aab_path: pathlib.Path, min_bytes: int = 5 * 1024 * 1024) -> dict[str, int]:
    size = aab_path.stat().st_size
    if size < min_bytes:
        raise ValueError(f"AAB is unexpectedly small ({size} bytes < {min_bytes} bytes): {aab_path}")

    with zipfile.ZipFile(aab_path, "r") as zf:
        corrupt_entry = zf.testzip()
        if corrupt_entry is not None:
            raise ValueError(f"AAB ZIP integrity check failed at entry '{corrupt_entry}': {aab_path}")
        entries = {info.filename: info.file_size for info in zf.infolist()}

    required_entries = [
        "BundleConfig.pb",
        "base/manifest/AndroidManifest.xml",
        "base/resources.pb",
        "base/assets/webapp/index.html",
        "base/assets/webapp/manifest.json",
        "base/assets/webapp/assets/icons/prayer.png",
        "base/assets/webapp/assets/icons/rafeeq-icon-192.png",
        "base/assets/webapp/assets/icons/rafeeq-icon-512.png",
    ]
    missing = [name for name in required_entries if entries.get(name, 0) <= 0]
    if missing:
        raise ValueError(f"AAB is missing required entries {missing}: {aab_path}")

    has_dex = any(
        k.startswith("base/dex/classes") and k.endswith(".dex") and sz > 0
        for k, sz in entries.items()
    )
    if not has_dex:
        raise ValueError(f"AAB is missing base/dex/classes*.dex bytecode: {aab_path}")

    has_js = any(
        k.startswith("base/assets/webapp/assets/") and k.endswith(".js") and sz > 0
        for k, sz in entries.items()
    )
    has_css = any(
        k.startswith("base/assets/webapp/assets/") and k.endswith(".css") and sz > 0
        for k, sz in entries.items()
    )
    if not has_js or not has_css:
        raise ValueError(f"AAB is missing Vite JS/CSS bundles under base/assets/webapp/assets/: {aab_path}")

    audio_dir = pathlib.Path("android/app/src/main/assets/audio")
    if audio_dir.is_dir():
        expected_mp3s = sorted(p.name for p in audio_dir.glob("*.mp3"))
        missing_mp3s = [name for name in expected_mp3s if entries.get(f"base/assets/audio/{name}", 0) <= 0]
        if missing_mp3s:
            raise ValueError(f"AAB is missing bundled MP3 audio assets under base/assets/audio/: {missing_mp3s}")
    else:
        has_mp3 = any(k.startswith("base/assets/audio/") and k.endswith(".mp3") and sz > 0 for k, sz in entries.items())
        if not has_mp3:
            raise ValueError(f"AAB is missing bundled MP3 audio assets: {aab_path}")

    drawable_dir = pathlib.Path("android/app/src/main/res/drawable-nodpi")
    if drawable_dir.is_dir():
        expected_drawables = sorted({p.stem for p in drawable_dir.iterdir() if p.is_file()} | {"ic_notification_muslim_plus"})
        present_drawable_stems = {
            k.rsplit("/", 1)[-1].split(".", 1)[0]
            for k, sz in entries.items()
            if k.startswith("base/res/drawable") and sz > 0
        }
        missing_drawables = [d for d in expected_drawables if d not in present_drawable_stems]
        if missing_drawables:
            raise ValueError(f"AAB is missing drawable resources under base/res/drawable*: {missing_drawables}")

    return entries


def has_signature_entries(entries: dict[str, int]) -> bool:
    has_sf = any(k.startswith("META-INF/") and k.endswith(".SF") and sz > 0 for k, sz in entries.items())
    has_sig = any(
        k.startswith("META-INF/") and (k.endswith(".RSA") or k.endswith(".DSA") or k.endswith(".EC")) and sz > 0
        for k, sz in entries.items()
    )
    return has_sf and has_sig


def verify_aab_signature(aab_path: pathlib.Path, variant: str, entries: dict[str, int]) -> None:
    if not has_signature_entries(entries):
        raise RuntimeError(f"AAB is unsigned (missing META-INF/*.SF or signature block): {aab_path}")

    jarsigner = shutil.which("jarsigner")
    if not jarsigner:
        raise RuntimeError("jarsigner binary is required to verify AAB signature")

    proc = subprocess.run(
        [jarsigner, "-verify", "-verbose", "-certs", str(aab_path)],
        text=True,
        capture_output=True,
    )
    output = proc.stdout + "\n" + proc.stderr
    if proc.returncode != 0 or "jar verified." not in output:
        raise RuntimeError(f"jarsigner verification failed for {aab_path}:\n{output}")
    if variant == "release" and "CN=Android Debug" in output:
        raise RuntimeError("Release AAB must NEVER be signed with the Android Debug certificate")


def verify_zip_extraction_roundtrip(aab_path: pathlib.Path) -> None:
    expected_hash = sha256_file(aab_path)
    with tempfile.TemporaryDirectory(prefix="aab_zip_verify_") as tmp_dir:
        tmp_root = pathlib.Path(tmp_dir)
        zip_path = tmp_root / "aab-artifact-test.zip"
        extract_dir = tmp_root / "extracted"
        extract_dir.mkdir(parents=True, exist_ok=True)

        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.write(aab_path, arcname=aab_path.name)

        with zipfile.ZipFile(zip_path, "r") as zf:
            bad = zf.testzip()
            if bad is not None:
                raise RuntimeError(f"AAB artifact ZIP round-trip corruption on entry {bad}")
            zf.extract(aab_path.name, path=extract_dir)

        extracted_aab = extract_dir / aab_path.name
        if not extracted_aab.is_file() or sha256_file(extracted_aab) != expected_hash:
            raise RuntimeError("Failed to extract AAB cleanly from ZIP archive (checksum mismatch)")


def main() -> int:
    parser = argparse.ArgumentParser(description="Locate, validate, and stage built Android App Bundle (.aab).")
    parser.add_argument("variant", choices=["debug", "release"], help="Build variant to verify")
    parser.add_argument("--bundle-root", default="android/app/build/outputs/bundle", help="Gradle bundle output root")
    parser.add_argument("--stage-dir", default="", help="Optional clean directory to stage the verified .aab")
    parser.add_argument("--version-name", default="", help="Version name used for staged Play-ready .aab filename")
    parser.add_argument("--verify-signature", action="store_true", help="Verify AAB signature with jarsigner")
    parser.add_argument("--unsigned", action="store_true", help="Verify AAB structurally when built without signing keys")
    parser.add_argument("--github-output", default="", help="Optional path to $GITHUB_OUTPUT")
    args = parser.parse_args()

    bundle_root = pathlib.Path(args.bundle_root)
    aab_path = locate_aab(bundle_root, args.variant)
    print(f"Located {args.variant} AAB: {aab_path} ({aab_path.stat().st_size} bytes)")

    entries = validate_aab_archive(aab_path)
    verify_zip_extraction_roundtrip(aab_path)

    is_signed = has_signature_entries(entries)
    if args.verify_signature:
        verify_aab_signature(aab_path, args.variant, entries)
        is_signed = True
        print("Verified AAB JAR signature via jarsigner (non-debug certificate confirmed).")
    elif args.unsigned:
        if is_signed:
            verify_aab_signature(aab_path, args.variant, entries)
            print("Note: AAB contained a valid non-debug signature despite --unsigned flag.")
        else:
            print("Verified unsigned AAB archive structure (requires Release Keystore signing before Google Play upload).")

    version_name = args.version_name.strip() or read_gradle_version_name(pathlib.Path("android/app/build.gradle"))
    signed_suffix = "" if is_signed else "-unsigned"
    staged_name = f"AlMoazen-v{version_name}-{args.variant}{signed_suffix}.aab"

    staged_path = aab_path
    if args.stage_dir:
        stage_dir = pathlib.Path(args.stage_dir)
        shutil.rmtree(stage_dir, ignore_errors=True)
        stage_dir.mkdir(parents=True, exist_ok=True)
        staged_path = stage_dir / staged_name
        shutil.copy2(aab_path, staged_path)
        validate_aab_archive(staged_path)

    if args.github_output:
        gh_out = pathlib.Path(args.github_output)
        with gh_out.open("a", encoding="utf-8") as f:
            f.write(f"aab_path={aab_path.as_posix()}\n")
            f.write(f"staged_aab_path={staged_path.as_posix()}\n")
            f.write(f"aab_name={staged_path.name}\n")
            f.write(f"aab_size_bytes={staged_path.stat().st_size}\n")
            f.write(f"aab_signed={'true' if is_signed else 'false'}\n")
            if args.variant == "release":
                f.write("release_aab_ready=true\n")

    print(f"Verified {args.variant} AAB successfully ({'signed' if is_signed else 'unsigned'}): {staged_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
