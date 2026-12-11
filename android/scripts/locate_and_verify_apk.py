#!/usr/bin/env python3
"""
Locates an Android APK from Gradle's actual output directory / output-metadata.json,
validates that it is a non-empty, uncorrupted, signed & 4-byte-aligned APK archive,
verifies ZIP round-trip extraction integrity, and stages it for GitHub Actions upload.
"""

import argparse
import hashlib
import json
import pathlib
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


def locate_apk(apk_root: pathlib.Path, variant: str) -> pathlib.Path:
    variant_dir = apk_root / variant
    candidates: list[pathlib.Path] = []

    metadata_file = variant_dir / "output-metadata.json"
    if metadata_file.is_file():
        try:
            meta = json.loads(metadata_file.read_text(encoding="utf-8"))
            for elem in meta.get("elements", []):
                out_name = elem.get("outputFile")
                if out_name:
                    candidate = variant_dir / out_name
                    if candidate.is_file():
                        candidates.append(candidate)
        except Exception as exc:
            print(f"WARNING: Could not parse {metadata_file}: {exc}", file=sys.stderr)

    if not candidates and variant_dir.is_dir():
        for p in sorted(variant_dir.rglob("*.apk")):
            name_lower = p.name.lower()
            if "unaligned" in name_lower or "androidtest" in name_lower:
                continue
            candidates.append(p)

    if not candidates and apk_root.is_dir():
        for p in sorted(apk_root.rglob("*.apk")):
            name_lower = p.name.lower()
            if "unaligned" in name_lower or "androidtest" in name_lower:
                continue
            if variant.lower() in str(p).lower():
                candidates.append(p)

    valid = [p for p in candidates if p.is_file() and p.stat().st_size > 0]
    if not valid:
        found_debug = [str(p) for p in apk_root.rglob("*")] if apk_root.exists() else []
        raise FileNotFoundError(
            f"No non-empty {variant} APK found under {apk_root}. Found entries: {found_debug[:30]}"
        )

    # Prefer the largest matching APK if multiple exist
    valid.sort(key=lambda p: p.stat().st_size, reverse=True)
    return valid[0]


def validate_apk_archive(apk_path: pathlib.Path, min_bytes: int = 100 * 1024) -> None:
    size = apk_path.stat().st_size
    if size < min_bytes:
        raise ValueError(f"APK is unexpectedly small ({size} bytes < {min_bytes} bytes): {apk_path}")

    with zipfile.ZipFile(apk_path, "r") as zf:
        corrupt_entry = zf.testzip()
        if corrupt_entry is not None:
            raise ValueError(f"APK ZIP integrity check failed at entry '{corrupt_entry}': {apk_path}")

        entries = {info.filename: info.file_size for info in zf.infolist()}

    required_entries = [
        "AndroidManifest.xml",
        "resources.arsc",
        "assets/webapp/index.html",
        "assets/webapp/manifest.json",
    ]
    missing = [name for name in required_entries if entries.get(name, 0) <= 0]
    if missing:
        raise ValueError(f"APK is missing required entries {missing}: {apk_path}")

    has_dex = any(k.startswith("classes") and k.endswith(".dex") and sz > 0 for k, sz in entries.items())
    if not has_dex:
        raise ValueError(f"APK is missing classes*.dex bytecode: {apk_path}")

    audio_dir = pathlib.Path("android/app/src/main/assets/audio")
    if audio_dir.is_dir():
        expected_mp3s = [p.name for p in audio_dir.glob("*.mp3")]
        missing_mp3s = [name for name in sorted(expected_mp3s) if entries.get(f"assets/audio/{name}", 0) <= 0]
        if missing_mp3s:
            raise ValueError(f"APK is missing bundled offline MP3 audio assets under assets/audio/: {missing_mp3s}")
    else:
        has_mp3 = any(k.startswith("assets/audio/") and k.endswith(".mp3") and sz > 0 for k, sz in entries.items())
        if not has_mp3:
            raise ValueError(f"APK is missing bundled offline MP3 audio assets under assets/audio/: {apk_path}")

    has_js = any(k.startswith("assets/webapp/assets/") and k.endswith(".js") and sz > 0 for k, sz in entries.items())
    has_css = any(k.startswith("assets/webapp/assets/") and k.endswith(".css") and sz > 0 for k, sz in entries.items())
    if not has_js or not has_css:
        raise ValueError(f"APK is missing compiled Vite webapp JS/CSS bundles under assets/webapp/assets/: {apk_path}")


def verify_zip_extraction_roundtrip(apk_path: pathlib.Path) -> None:
    expected_hash = sha256_file(apk_path)
    with tempfile.TemporaryDirectory(prefix="apk_zip_verify_") as tmp_dir:
        tmp_root = pathlib.Path(tmp_dir)
        zip_path = tmp_root / "artifact-test.zip"
        extract_dir = tmp_root / "extracted"
        extract_dir.mkdir(parents=True, exist_ok=True)

        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.write(apk_path, arcname=apk_path.name)

        with zipfile.ZipFile(zip_path, "r") as zf:
            bad = zf.testzip()
            if bad is not None:
                raise RuntimeError(f"Artifact ZIP round-trip corruption on entry {bad}")
            zf.extract(apk_path.name, path=extract_dir)

        extracted_apk = extract_dir / apk_path.name
        if not extracted_apk.is_file() or sha256_file(extracted_apk) != expected_hash:
            raise RuntimeError("Failed to extract APK cleanly from ZIP archive (checksum mismatch)")


def run_build_tool(cmd: list[str], label: str) -> str:
    proc = subprocess.run(cmd, text=True, capture_output=True)
    if proc.returncode != 0:
        detail = (proc.stdout + "\n" + proc.stderr).strip()
        raise RuntimeError(f"{label} failed (exit={proc.returncode}):\n{detail}")
    return proc.stdout + proc.stderr


def main() -> int:
    parser = argparse.ArgumentParser(description="Locate, validate, and stage built Android APK.")
    parser.add_argument("variant", choices=["debug", "release"], help="Build variant to verify")
    parser.add_argument("build_tools_dir", nargs="?", default="", help="Path to Android SDK build-tools/<version>")
    parser.add_argument("--apk-root", default="android/app/build/outputs/apk", help="Gradle APK output root")
    parser.add_argument("--stage-dir", default="", help="Optional clean directory to stage the verified APK")
    parser.add_argument("--unsigned", action="store_true", help="Stage unsigned Release APK cleanly without asserting signature")
    parser.add_argument("--github-output", default="", help="Optional path to $GITHUB_OUTPUT")
    args = parser.parse_args()

    apk_root = pathlib.Path(args.apk_root)
    apk_path = locate_apk(apk_root, args.variant)
    print(f"Located {args.variant} APK: {apk_path} ({apk_path.stat().st_size} bytes)")

    validate_apk_archive(apk_path)
    verify_zip_extraction_roundtrip(apk_path)

    if args.build_tools_dir:
        bt = pathlib.Path(args.build_tools_dir)
        aapt2 = bt / "aapt2"
        zipalign = bt / "zipalign"
        apksigner = bt / "apksigner"

        badging = run_build_tool([str(aapt2), "dump", "badging", str(apk_path)], "aapt2 dump badging")
        print("\n".join(badging.splitlines()[:5]))

        run_build_tool([str(zipalign), "-c", "-v", "4", str(apk_path)], "zipalign -c -v 4")
        if not args.unsigned:
            verify_out = run_build_tool(
                [str(apksigner), "verify", "--verbose", "--print-certs", str(apk_path)],
                "apksigner verify",
            )
            print(verify_out)

            if args.variant == "release":
                if "Verified using v2 scheme (APK Signature Scheme v2): true" not in verify_out:
                    raise RuntimeError("Release APK missing APK Signature Scheme v2")
                if "Verified using v3 scheme (APK Signature Scheme v3): true" not in verify_out:
                    raise RuntimeError("Release APK missing APK Signature Scheme v3")
                if "CN=Android Debug" in verify_out:
                    raise RuntimeError("Release APK must NEVER be signed with Android Debug certificate")

        if args.variant == "release":
            res_dump_out = run_build_tool([str(aapt2), "dump", "resources", str(apk_path)], "aapt2 dump resources")
            with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".log", delete=False) as tf:
                tf.write(res_dump_out)
                res_dump_path = tf.name
            try:
                verifier = pathlib.Path(__file__).with_name("verify_release_apk.py")
                rel_out = run_build_tool([sys.executable, str(verifier), str(apk_path), res_dump_path], "verify_release_apk.py")
                print(rel_out.strip())
            finally:
                pathlib.Path(res_dump_path).unlink(missing_ok=True)

    staged_name = apk_path.name
    if args.unsigned and not staged_name.endswith("-unsigned.apk"):
        staged_name = f"{apk_path.stem}-unsigned{apk_path.suffix}"

    staged_path = apk_path
    if args.stage_dir:
        stage_dir = pathlib.Path(args.stage_dir)
        shutil.rmtree(stage_dir, ignore_errors=True)
        stage_dir.mkdir(parents=True, exist_ok=True)
        staged_path = stage_dir / staged_name
        shutil.copy2(apk_path, staged_path)
        validate_apk_archive(staged_path)

    if args.github_output:
        gh_out = pathlib.Path(args.github_output)
        with gh_out.open("a", encoding="utf-8") as f:
            f.write(f"apk_path={apk_path.as_posix()}\n")
            f.write(f"staged_apk_path={staged_path.as_posix()}\n")
            f.write(f"apk_name={staged_path.name}\n")
            f.write(f"apk_size_bytes={staged_path.stat().st_size}\n")
            f.write(f"apk_signed={'false' if args.unsigned else 'true'}\n")
            if args.variant == "debug":
                f.write("debug_apk_ready=true\n")
            else:
                f.write("release_apk_ready=true\n")

    print(f"Verified {args.variant} APK successfully ({'unsigned' if args.unsigned else 'signed'}): {staged_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
